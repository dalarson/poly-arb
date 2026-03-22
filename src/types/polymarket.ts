// Polymarket CLOB WebSocket message types and data structures

export interface OrderbookUpdate {
  asset_id: string;
  timestamp: number;
  bids: PriceLevel[];
  asks: PriceLevel[];
}

export interface PriceLevel {
  price: number;
  size: number;
}

export interface OrderbookSnapshot {
  asset_id: string;
  timestamp: number;
  bids: PriceLevel[];
  asks: PriceLevel[];
}

export interface Order {
  id: string;
  asset_id: string;
  side: 'buy' | 'sell';
  price: number;
  size: number;
  timestamp: number;
}

export interface OrderFill {
  order_id: string;
  asset_id: string;
  filled_size: number;
  price: number;
  timestamp: number;
}

export interface Market {
  id: string;
  question: string;
  outcomes: string[];
  prices: number[];
}

// WebSocket message types from Polymarket CLOB
export type CLOBMessage = 
  | { type: 'subscribed'; asset_ids: string[] }
  | { type: 'unsubscribed'; asset_ids: string[] }
  | { type: 'orderbook'; data: OrderbookUpdate }
  | { type: 'fill'; data: OrderFill }
  | { type: 'error'; message: string };

export interface CLOBClientConfig {
  url: string;
  urls?: string[];
  reconnectAttempts?: number;
  reconnectDelay?: number;
}
