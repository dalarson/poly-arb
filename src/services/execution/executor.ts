import { TradeSignal, TradeLeg } from '../strategy/strategy';

export interface TradeResult {
  tradeId: number;
  signal: TradeSignal;
  status: 'filled' | 'partial' | 'failed';
  fills: LegFill[];
  totalCost: number;
  timestamp: number;
}

export interface LegFill {
  asset_id: string;
  outcome: string;
  side: 'buy' | 'sell';
  requested_price: number;
  fill_price: number;
  requested_size: number;
  fill_size: number;
  order_id?: string;
}

export interface TradeExecutor {
  executeTrade(signal: TradeSignal): Promise<TradeResult>;
  getMode(): 'live' | 'dry-run';
}
