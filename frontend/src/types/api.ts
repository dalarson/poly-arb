export interface ApiResponse<T> {
  data: T;
  timestamp: string;
}

export interface BotStatus {
  mode: string;
  uptime_ms: number;
  uptime_formatted: string;
  ws_connected: boolean;
  orderbook_count: number;
  markets_monitored: number;
}

export interface PortfolioState {
  totalBalance: number;
  deployed: number;
  available: number;
  unrealizedPnl: number;
  realizedPnl: number;
}

export interface PortfolioSnapshot {
  id: number;
  total_balance: number;
  deployed: number;
  available: number;
  unrealized_pnl: number | null;
  realized_pnl: number | null;
  snapshot_at: string;
}

export interface Position {
  id: number;
  asset_id: string;
  market_id: string;
  outcome: string | null;
  side: 'buy' | 'sell';
  size: number;
  avg_price: number;
  cost_basis: number;
  current_val: number | null;
  unrealized_pnl: number | null;
  updated_at: string;
}

export interface Trade {
  id: number;
  market_id: string;
  question: string | null;
  mode: 'live' | 'dry-run';
  status: 'pending' | 'partial' | 'filled' | 'failed' | 'cancelled';
  basket_cost: number | null;
  expected_profit: number | null;
  realized_pnl: number | null;
  legs_json: string;
  created_at: string;
  updated_at: string;
  settled_at: string | null;
}

export interface TradeStats {
  total: number;
  filled: number;
  failed: number;
  win_count: number;
  loss_count: number;
  win_rate: number;
  avg_profit: number;
  total_realized_pnl: number;
  best_trade: number;
  worst_trade: number;
}

export interface Opportunity {
  id: number;
  market_id: string;
  question: string | null;
  basket_price: number;
  profit_margin: number;
  outcomes_json: string;
  detected_at: string;
  acted_on: number;
  trade_id: number | null;
}

export interface LogEntry {
  level: 'debug' | 'info' | 'warn' | 'error';
  message: string;
  source: string;
  timestamp: string;
}
