import { OrderbookUpdate, PriceLevel, OrderbookSnapshot, CLOBMessage } from '../types/polymarket';
import { Logger } from '../utils/logger';

export class OrderbookManager {
  private orderbooks: Map<string, OrderbookSnapshot> = new Map();
  private logger: Logger;

  constructor(logger: Logger) {
    this.logger = logger;
  }

  updateOrderbook(update: OrderbookUpdate): void {
    const { asset_id, bids, asks, timestamp } = update;

    this.orderbooks.set(asset_id, {
      asset_id,
      timestamp,
      bids: this.sortPriceLevels(bids, 'desc'),
      asks: this.sortPriceLevels(asks, 'asc'),
    });

    const spread = this.getSpread(asset_id);
    if (spread !== null) {
      this.logger.debug(`${asset_id} - Spread: ${spread.toFixed(4)}, Best Bid: ${this.getBestBid(asset_id)}, Best Ask: ${this.getBestAsk(asset_id)}`);
    }
  }

  processMessage(message: CLOBMessage): void {
    if (message.type === 'orderbook') {
      this.updateOrderbook(message.data);
    }
  }

  private sortPriceLevels(levels: PriceLevel[], direction: 'asc' | 'desc'): PriceLevel[] {
    const sorted = [...levels].sort((a, b) => a.price - b.price);
    return direction === 'desc' ? sorted.reverse() : sorted;
  }

  getOrderbook(assetId: string): OrderbookSnapshot | null {
    return this.orderbooks.get(assetId) || null;
  }

  getBestBid(assetId: string): number | null {
    const orderbook = this.orderbooks.get(assetId);
    if (!orderbook || orderbook.bids.length === 0) return null;
    return orderbook.bids[0].price;
  }

  getBestAsk(assetId: string): number | null {
    const orderbook = this.orderbooks.get(assetId);
    if (!orderbook || orderbook.asks.length === 0) return null;
    return orderbook.asks[0].price;
  }

  getSpread(assetId: string): number | null {
    const bid = this.getBestBid(assetId);
    const ask = this.getBestAsk(assetId);

    if (bid === null || ask === null) return null;
    return ask - bid;
  }

  getMidPrice(assetId: string): number | null {
    const bid = this.getBestBid(assetId);
    const ask = this.getBestAsk(assetId);

    if (bid === null || ask === null) return null;
    return (bid + ask) / 2;
  }

  getOrderbookDepth(assetId: string, levels: number = 5): { bids: PriceLevel[]; asks: PriceLevel[] } | null {
    const orderbook = this.orderbooks.get(assetId);
    if (!orderbook) return null;

    return {
      bids: orderbook.bids.slice(0, levels),
      asks: orderbook.asks.slice(0, levels),
    };
  }

  getAllOrderbooks(): OrderbookSnapshot[] {
    return Array.from(this.orderbooks.values());
  }

  clear(): void {
    this.orderbooks.clear();
  }

  clearAsset(assetId: string): void {
    this.orderbooks.delete(assetId);
  }
}
