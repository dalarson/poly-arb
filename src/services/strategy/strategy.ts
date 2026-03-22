export interface TradeLeg {
  asset_id: string;
  outcome: string;
  side: 'buy' | 'sell';
  price: number;
  size: number;
}

export interface TradeSignal {
  strategy: string;
  market_id: string;
  question: string;
  legs: TradeLeg[];
  basket_price: number;
  expected_profit: number;
  profit_margin: number;
  timestamp: number;
}

export interface StrategyContext {
  marketConfigs: Array<{
    id: string;
    question: string;
    asset_ids: { [outcome: string]: string };
  }>;
}

export interface Strategy {
  readonly name: string;
  scan(context: StrategyContext): TradeSignal[];
}
