import { BasketArbitrageDetector } from './services/basket-detector';
import { OrderbookManager } from './services/orderbook';
import { Logger } from './utils/logger';

/**
 * Demo: Basket Arbitrage Detection with Polymarket Fees
 * Shows how the detector accounts for 2% winner's fee
 */

const logger = new Logger(true);
const orderbook = new OrderbookManager(logger);
const detector = new BasketArbitrageDetector(orderbook, logger, 0.005, 0.02); // 0.5% min profit, 2% fee

console.log('\n=== Basket Arbitrage Detector Demo (with Polymarket 2% fee) ===\n');

// Simulate market data
const markets = [
  {
    id: 'market-1',
    question: 'Will Trump win 2024 US Presidential Election?',
    outcomes: [
      { id: 'yes', name: 'Yes', price: 0.52 },
      { id: 'no', name: 'No', price: 0.47 },
    ],
  },
  {
    id: 'market-2',
    question: 'Will AI reach AGI by 2025?',
    outcomes: [
      { id: 'yes', name: 'Yes', price: 0.15 },
      { id: 'no', name: 'No', price: 0.84 },
    ],
  },
  {
    id: 'market-3',
    question: 'Will Bitcoin exceed $100k in 2024?',
    outcomes: [
      { id: 'yes', name: 'Yes', price: 0.45 },
      { id: 'no', name: 'No', price: 0.38 },
      { id: 'under', name: 'Under $50k', price: 0.15 },
    ],
  },
  {
    id: 'market-4',
    question: 'Will Fed raise rates next meeting?',
    outcomes: [
      { id: 'yes', name: 'Yes', price: 0.60 },
      { id: 'no', name: 'No', price: 0.37 },
    ],
  },
  {
    id: 'market-5',
    question: 'Highly mispriced market (strong arbitrage)',
    outcomes: [
      { id: 'yes', name: 'Yes', price: 0.40 },
      { id: 'no', name: 'No', price: 0.55 },
    ],
  },
];

console.log(`Polymarket Winner Fee: 2%\nResolution Value: $0.98 (after fee)\n`);
console.log('Scanning markets for arbitrage opportunities...\n');

let opportunitiesFound = 0;

for (const market of markets) {
  const opportunity = detector.detectBasketOpportunities(
    market.id,
    market.question,
    market.outcomes
  );

  const basketPrice = market.outcomes.reduce((sum, o) => sum + o.price, 0);
  const profitWithoutFee = 1.0 - basketPrice;
  const profitWithFee = 0.98 - basketPrice;

  if (opportunity) {
    opportunitiesFound++;
    console.log(detector.formatOpportunity(opportunity));
  } else {
    console.log(`❌ ${market.question}`);
    console.log(`   Basket: ${basketPrice.toFixed(4)}`);
    console.log(`   Profit without fee: ${(profitWithoutFee * 100).toFixed(2)}% → with fee: ${(profitWithFee * 100).toFixed(2)}% (LOSS!)\n`);
  }
}

console.log(`\n📊 Summary: Found ${opportunitiesFound} profitable arbitrage opportunities\n`);

// Show impact of different fees
console.log('='.repeat(60));
console.log('\nImpact of Different Fee Structures:\n');

const testMarket = {
  question: 'Test Market',
  outcomes: [
    { id: 'yes', name: 'Yes', price: 0.40 },
    { id: 'no', name: 'No', price: 0.55 },
  ],
};

const basketPrice = 0.95;
const fees = [0.01, 0.02, 0.03, 0.05];

for (const fee of fees) {
  detector.setWinnerFee(fee);
  const opportunity = detector.detectBasketOpportunities(
    'test',
    testMarket.question,
    testMarket.outcomes
  );

  const profitMargin = (1.0 * (1 - fee)) - basketPrice;
  const status = opportunity ? '✓ PROFITABLE' : '✗ UNPROFITABLE';

  console.log(`Fee ${(fee * 100).toFixed(1)}%: ${status} - Profit ${(profitMargin * 100).toFixed(2)}%`);
}

console.log('\n' + '='.repeat(60));
console.log('\nKey Takeaway:');
console.log('- Basket arbitrage profit = Resolution Value - Basket Cost');
console.log('- Resolution Value = $1.00 × (1 - Fee%)');
console.log('- With 2% fee, need basket < $0.98 to profit');
console.log('- Higher fees require wider spreads to find opportunities\n');

