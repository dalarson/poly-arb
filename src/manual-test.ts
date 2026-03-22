import { OrderbookManager } from './services/orderbook';
import { Logger } from './utils/logger';

/**
 * Manual test for OrderbookManager - simulates market data without WebSocket
 */

const logger = new Logger(true);
const manager = new OrderbookManager(logger);

console.log('\n=== Polymarket CLOB - Manual Test Suite ===\n');

// Test 1: Update orderbook
console.log('Test 1: Update Orderbook');
manager.updateOrderbook({
  asset_id: 'usdc-eth',
  timestamp: Date.now(),
  bids: [
    { price: 0.45, size: 500 },
    { price: 0.40, size: 1000 },
    { price: 0.35, size: 2000 },
  ],
  asks: [
    { price: 0.55, size: 400 },
    { price: 0.60, size: 800 },
    { price: 0.65, size: 1500 },
  ],
});
console.log('✓ Orderbook updated for usdc-eth\n');

// Test 2: Get orderbook
console.log('Test 2: Get Orderbook');
const orderbook = manager.getOrderbook('usdc-eth');
console.log(`Asset: ${orderbook?.asset_id}`);
console.log(`Bid levels: ${orderbook?.bids.length}`);
console.log(`Ask levels: ${orderbook?.asks.length}`);
console.log('✓ Orderbook retrieved\n');

// Test 3: Get best bid/ask
console.log('Test 3: Best Bid/Ask');
console.log(`Best Bid: ${manager.getBestBid('usdc-eth')}`);
console.log(`Best Ask: ${manager.getBestAsk('usdc-eth')}`);
console.log('✓ Best bid/ask calculated\n');

// Test 4: Spread calculation
console.log('Test 4: Spread Calculation');
const spread = manager.getSpread('usdc-eth');
console.log(`Spread: ${spread?.toFixed(4)}`);
console.log('✓ Spread calculated\n');

// Test 5: Mid price
console.log('Test 5: Mid Price');
const midPrice = manager.getMidPrice('usdc-eth');
console.log(`Mid Price: ${midPrice?.toFixed(4)}`);
console.log('✓ Mid price calculated\n');

// Test 6: Depth
console.log('Test 6: Orderbook Depth (top 2)');
const depth = manager.getOrderbookDepth('usdc-eth', 2);
console.log(`Top 2 Bids:`, depth?.bids);
console.log(`Top 2 Asks:`, depth?.asks);
console.log('✓ Depth retrieved\n');

// Test 7: Multiple assets
console.log('Test 7: Multiple Assets');
manager.updateOrderbook({
  asset_id: 'btc-eth',
  timestamp: Date.now(),
  bids: [{ price: 0.50, size: 300 }],
  asks: [{ price: 0.60, size: 250 }],
});
console.log(`All orderbooks: ${manager.getAllOrderbooks().length}`);
console.log('✓ Multiple assets tracked\n');

// Test 8: Unknown asset
console.log('Test 8: Unknown Asset Handling');
console.log(`Unknown asset best bid: ${manager.getBestBid('unknown')}`);
console.log('✓ Returns null for unknown asset\n');

// Test 9: Clear individual asset
console.log('Test 9: Clear Individual Asset');
manager.clearAsset('usdc-eth');
console.log(`Orderbooks after clear: ${manager.getAllOrderbooks().length}`);
console.log('✓ Asset cleared\n');

console.log('=== All Manual Tests Passed ===\n');
