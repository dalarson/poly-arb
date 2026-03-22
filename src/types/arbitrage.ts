export interface MarketOutcome {
  id: string;
  name: string;
  price: number;
}

export interface Market {
  id: string;
  question_id: string;
  condition_id: string;
  question: string;
  outcomes: MarketOutcome[];
  active: boolean;
}

export interface BasketOpportunity {
  market_id: string;
  question: string;
  basket_price: number;
  profit_margin: number;
  outcomes: MarketOutcome[];
  timestamp: number;
}

export interface ArbitrageAlert {
  type: 'basket_opportunity';
  opportunity: BasketOpportunity;
  severity: 'high' | 'medium' | 'low';
}
