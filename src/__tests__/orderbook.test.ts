import { OrderbookManager } from '../services/orderbook';
import { Logger } from '../utils/logger';

describe('OrderbookManager', () => {
  let manager: OrderbookManager;
  let logger: Logger;

  beforeEach(() => {
    logger = new Logger(false);
    manager = new OrderbookManager(logger);
  });

  test('should update orderbook correctly', () => {
    manager.updateOrderbook({
      asset_id: 'test-asset',
      timestamp: Date.now(),
      bids: [{ price: 0.55, size: 100 }, { price: 0.50, size: 200 }],
      asks: [{ price: 0.65, size: 150 }, { price: 0.70, size: 100 }],
    });

    const orderbook = manager.getOrderbook('test-asset');
    expect(orderbook).not.toBeNull();
    expect(orderbook?.bids.length).toBe(2);
    expect(orderbook?.asks.length).toBe(2);
  });

  test('should calculate best bid correctly', () => {
    manager.updateOrderbook({
      asset_id: 'test-asset',
      timestamp: Date.now(),
      bids: [{ price: 0.55, size: 100 }, { price: 0.50, size: 200 }],
      asks: [{ price: 0.65, size: 150 }],
    });

    expect(manager.getBestBid('test-asset')).toBe(0.55);
  });

  test('should calculate best ask correctly', () => {
    manager.updateOrderbook({
      asset_id: 'test-asset',
      timestamp: Date.now(),
      bids: [{ price: 0.55, size: 100 }],
      asks: [{ price: 0.65, size: 150 }, { price: 0.70, size: 100 }],
    });

    expect(manager.getBestAsk('test-asset')).toBe(0.65);
  });

  test('should calculate spread correctly', () => {
    manager.updateOrderbook({
      asset_id: 'test-asset',
      timestamp: Date.now(),
      bids: [{ price: 0.55, size: 100 }],
      asks: [{ price: 0.65, size: 150 }],
    });

    expect(manager.getSpread('test-asset')).toBeCloseTo(0.1, 10);
  });

  test('should calculate mid price correctly', () => {
    manager.updateOrderbook({
      asset_id: 'test-asset',
      timestamp: Date.now(),
      bids: [{ price: 0.55, size: 100 }],
      asks: [{ price: 0.65, size: 150 }],
    });

    expect(manager.getMidPrice('test-asset')).toBeCloseTo(0.6, 10);
  });

  test('should return null for unknown asset', () => {
    expect(manager.getBestBid('unknown')).toBeNull();
    expect(manager.getBestAsk('unknown')).toBeNull();
    expect(manager.getSpread('unknown')).toBeNull();
  });

  test('should return orderbook depth correctly', () => {
    manager.updateOrderbook({
      asset_id: 'test-asset',
      timestamp: Date.now(),
      bids: [
        { price: 0.55, size: 100 },
        { price: 0.50, size: 200 },
        { price: 0.45, size: 300 },
      ],
      asks: [
        { price: 0.65, size: 150 },
        { price: 0.70, size: 100 },
        { price: 0.75, size: 50 },
      ],
    });

    const depth = manager.getOrderbookDepth('test-asset', 2);
    expect(depth).not.toBeNull();
    expect(depth?.bids.length).toBe(2);
    expect(depth?.asks.length).toBe(2);
  });

  test('should clear individual asset', () => {
    manager.updateOrderbook({
      asset_id: 'asset-1',
      timestamp: Date.now(),
      bids: [{ price: 0.55, size: 100 }],
      asks: [{ price: 0.65, size: 150 }],
    });

    manager.updateOrderbook({
      asset_id: 'asset-2',
      timestamp: Date.now(),
      bids: [{ price: 0.50, size: 200 }],
      asks: [{ price: 0.70, size: 100 }],
    });

    manager.clearAsset('asset-1');
    expect(manager.getOrderbook('asset-1')).toBeNull();
    expect(manager.getOrderbook('asset-2')).not.toBeNull();
  });

  test('should clear all assets', () => {
    manager.updateOrderbook({
      asset_id: 'asset-1',
      timestamp: Date.now(),
      bids: [{ price: 0.55, size: 100 }],
      asks: [{ price: 0.65, size: 150 }],
    });

    manager.clear();
    expect(manager.getAllOrderbooks().length).toBe(0);
  });
});
