import { createContext, useContext, useEffect, useState, useRef, type ReactNode } from 'react';
import type {
  BotStatus,
  PortfolioState,
  PortfolioSnapshot,
  Position,
  Trade,
  TradeStats,
  Opportunity,
  LogEntry,
} from '../types/api';

interface BotData {
  connected: boolean;
  status: BotStatus | null;
  portfolio: PortfolioState | null;
  portfolioHistory: PortfolioSnapshot[];
  positions: Position[];
  trades: Trade[];
  tradeStats: TradeStats | null;
  opportunities: Opportunity[];
  logs: LogEntry[];
}

const MAX_LOGS = 500;

const defaultData: BotData = {
  connected: false,
  status: null,
  portfolio: null,
  portfolioHistory: [],
  positions: [],
  trades: [],
  tradeStats: null,
  opportunities: [],
  logs: [],
};

const BotDataContext = createContext<BotData>(defaultData);

export function useBotData() {
  return useContext(BotDataContext);
}

const WS_URL = `ws://${window.location.hostname}:3001/ws`;
const RECONNECT_DELAY_MS = 2000;

export function BotDataProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<BotData>(defaultData);
  const wsRef = useRef<WebSocket | null>(null);
  const reconnectTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    function connect() {
      const ws = new WebSocket(WS_URL);
      wsRef.current = ws;

      ws.onopen = () => {
        setData((prev) => ({ ...prev, connected: true }));
      };

      ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(event.data);
          handleMessage(msg);
        } catch {
          // ignore parse errors
        }
      };

      ws.onclose = () => {
        setData((prev) => ({ ...prev, connected: false }));
        wsRef.current = null;
        // Auto-reconnect
        reconnectTimer.current = setTimeout(connect, RECONNECT_DELAY_MS);
      };

      ws.onerror = () => {
        ws.close();
      };
    }

    function handleMessage(msg: { type: string; data: any }) {
      switch (msg.type) {
        case 'snapshot':
          setData((prev) => ({
            ...prev,
            connected: true,
            status: msg.data.status,
            portfolio: msg.data.portfolio,
            portfolioHistory: msg.data.portfolio_history,
            positions: msg.data.positions,
            trades: msg.data.trades,
            tradeStats: msg.data.trade_stats,
            opportunities: msg.data.opportunities,
            logs: msg.data.logs ?? prev.logs,
          }));
          break;
        case 'log':
          setData((prev) => {
            const logs = [...prev.logs, msg.data as LogEntry];
            if (logs.length > MAX_LOGS) logs.splice(0, logs.length - MAX_LOGS);
            return { ...prev, logs };
          });
          break;
        case 'logs':
          setData((prev) => ({ ...prev, logs: msg.data }));
          break;
        case 'status':
          setData((prev) => ({ ...prev, status: msg.data }));
          break;
        case 'portfolio':
          setData((prev) => ({ ...prev, portfolio: msg.data }));
          break;
        case 'portfolio_history':
          setData((prev) => ({ ...prev, portfolioHistory: msg.data }));
          break;
        case 'positions':
          setData((prev) => ({ ...prev, positions: msg.data }));
          break;
        case 'trades':
          setData((prev) => ({ ...prev, trades: msg.data }));
          break;
        case 'trade_stats':
          setData((prev) => ({ ...prev, tradeStats: msg.data }));
          break;
        case 'opportunities':
          setData((prev) => ({ ...prev, opportunities: msg.data }));
          break;
      }
    }

    connect();

    return () => {
      if (reconnectTimer.current) clearTimeout(reconnectTimer.current);
      if (wsRef.current) wsRef.current.close();
    };
  }, []);

  return (
    <BotDataContext.Provider value={data}>
      {children}
    </BotDataContext.Provider>
  );
}
