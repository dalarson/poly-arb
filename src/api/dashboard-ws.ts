import WebSocket, { WebSocketServer } from 'ws';
import type { Server } from 'http';
import { Logger, LogEntry } from '../utils/logger';
import type { Bot } from '../bot';

export type DashboardMessageType =
  | 'status'
  | 'portfolio'
  | 'portfolio_history'
  | 'positions'
  | 'trades'
  | 'trade_stats'
  | 'opportunities'
  | 'logs'
  | 'log'       // single log entry push
  | 'snapshot';  // bundled full state push

export interface DashboardMessage {
  type: DashboardMessageType;
  data: unknown;
  timestamp: string;
}

export class DashboardBroadcaster {
  private wss: WebSocketServer;
  private logger: Logger;
  private bot: Bot;
  private unsubscribeLog: (() => void) | null = null;

  constructor(httpServer: Server, bot: Bot, logger: Logger) {
    this.bot = bot;
    this.logger = logger;

    this.wss = new WebSocketServer({ server: httpServer, path: '/ws' });

    this.wss.on('connection', (ws) => {
      this.logger.debug('Dashboard client connected');

      // Send full state snapshot on connect
      this.sendTo(ws, this.buildSnapshot());

      ws.on('close', () => {
        this.logger.debug('Dashboard client disconnected');
      });
    });

    // Subscribe to log events and push them to dashboard clients in real-time
    this.unsubscribeLog = logger.onLog((entry: LogEntry) => {
      this.broadcast({
        type: 'log',
        data: entry,
        timestamp: entry.timestamp,
      });
    });
  }

  /** Broadcast a full state snapshot to all connected clients */
  broadcastSnapshot(): void {
    this.broadcast(this.buildSnapshot());
  }

  /** Broadcast a single topic update */
  broadcastTopic(type: DashboardMessageType, data: unknown): void {
    this.broadcast({
      type,
      data,
      timestamp: new Date().toISOString(),
    });
  }

  private buildSnapshot(): DashboardMessage {
    const status = {
      mode: this.bot.getMode(),
      uptime_ms: this.bot.getUptime(),
      uptime_formatted: formatUptime(this.bot.getUptime()),
      ws_connected: this.bot.isWsConnected(),
      orderbook_count: this.bot.getOrderbookCount(),
      markets_monitored: this.bot.getMarketCount(),
    };

    return {
      type: 'snapshot',
      data: {
        status,
        portfolio: this.bot.getPortfolioState(),
        portfolio_history: this.bot.snapshotsRepo.getHistory(500),
        positions: this.bot.positionsRepo.getAll(),
        trades: this.bot.tradesRepo.getRecent(50),
        trade_stats: this.bot.tradesRepo.getStats(),
        opportunities: this.bot.opportunitiesRepo.getRecent(50),
        logs: this.logger.getRecentLogs(200),
      },
      timestamp: new Date().toISOString(),
    };
  }

  private broadcast(message: DashboardMessage): void {
    const json = JSON.stringify(message);
    for (const client of this.wss.clients) {
      if (client.readyState === WebSocket.OPEN) {
        client.send(json);
      }
    }
  }

  private sendTo(ws: WebSocket, message: DashboardMessage): void {
    if (ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(message));
    }
  }

  close(): void {
    if (this.unsubscribeLog) {
      this.unsubscribeLog();
      this.unsubscribeLog = null;
    }
    this.wss.close();
  }
}

function formatUptime(ms: number): string {
  const seconds = Math.floor(ms / 1000);
  const minutes = Math.floor(seconds / 60);
  const hours = Math.floor(minutes / 60);

  if (hours > 0) return `${hours}h ${minutes % 60}m`;
  if (minutes > 0) return `${minutes}m ${seconds % 60}s`;
  return `${seconds}s`;
}
