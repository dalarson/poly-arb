import { BasketArbitrageDetector } from '../services/basket-detector';
import { OrderbookManager } from '../services/orderbook';
import { Logger } from '../utils/logger';

describe('BasketArbitrageDetector', () => {
  let detector: BasketArbitrageDetector;
  let orderbook: OrderbookManager;
  let logger: Logger;

  beforeEach(() => {
    logger = new Logger(false);
    orderbook = new OrderbookManager(logger);
    detector = new BasketArbitrageDetector(orderbook, logger, 0.005, 0.02); // 0.5% threshold, 2% fee
  });

  test('should show negative profit when fees exceed margin', () => {
    // With 2% fee, basket 0.99 loses money
    const opportunity = detector.detectBasketOpportunities(
      'market-1',
      'Will Trump win 2024?',
      [
        { id: 'yes', name: 'Yes', price: 0.52 },
        { id: 'no', name: 'No', price: 0.47 },
      ]
    );

    // This is a LOSS, so no opportunity reported
    expect(opportunity).toBeNull();
    // But if we had lower threshold, would show: -0.01 profit (loss)
  });

  test('should not report as arbitrage if fees eat into profit', () => {
    // With 2% fee, need basket < 0.98 to profit
    const opportunity = detector.detectBasketOpportunities(
      'market-1',
      'Will Trump win 2024?',
      [
        { id: 'yes', name: 'Yes', price: 0.52 },
        { id: 'no', name: 'No', price: 0.47 }, // Total 0.99, loses 1% after fee
      ]
    );

    expect(opportunity).toBeNull(); // Below threshold
  });

  test('should detect arbitrage only with strong enough margins after fee', () => {
    // Basket 0.96, Resolution 0.98, Profit 0.02 (2%)
    const opportunity = detector.detectBasketOpportunities(
      'market-1',
      'Test Market',
      [
        { id: 'yes', name: 'Yes', price: 0.48 },
        { id: 'no', name: 'No', price: 0.48 },
      ]
    );

    expect(opportunity).not.toBeNull();
    expect(opportunity?.profit_margin).toBeCloseTo(0.02, 2); // 2% profit after 2% fee
  });

  test('should respect profit threshold after fee', () => {
    detector.setThreshold(0.03); // 3% minimum

    // This has 2% profit after fee, below 3% threshold
    const opportunity = detector.detectBasketOpportunities(
      'market-1',
      'Test Market',
      [
        { id: 'yes', name: 'Yes', price: 0.48 },
        { id: 'no', name: 'No', price: 0.48 },
      ]
    );

    expect(opportunity).toBeNull();
  });

  test('should detect high profit opportunities even with fee', () => {
    // Basket 0.94, Resolution 0.98, Profit 0.04 (4%)
    const opportunity = detector.detectBasketOpportunities(
      'market-1',
      'Test Market',
      [
        { id: 'yes', name: 'Yes', price: 0.47 },
        { id: 'no', name: 'No', price: 0.47 },
      ]
    );

    expect(opportunity).not.toBeNull();
    expect(opportunity?.profit_margin).toBeCloseTo(0.04, 2);
  });

  test('should allow fee adjustment', () => {
    // Change fee to 5%
    detector.setWinnerFee(0.05);

    // Basket 0.96, Resolution 0.95, Profit -0.01 (LOSS)
    const opportunity = detector.detectBasketOpportunities(
      'market-1',
      'Test Market',
      [
        { id: 'yes', name: 'Yes', price: 0.48 },
        { id: 'no', name: 'No', price: 0.48 },
      ]
    );

    expect(opportunity).toBeNull(); // Now unprofitable with 5% fee
  });

  test('should handle markets with 3+ outcomes and fees', () => {
    // Basket 0.93, Resolution 0.98, Profit 0.05 (5%)
    const opportunity = detector.detectBasketOpportunities(
      'market-1',
      'Who will win?',
      [
        { id: 'a', name: 'Trump', price: 0.40 },
        { id: 'b', name: 'Biden', price: 0.30 },
        { id: 'c', name: 'Other', price: 0.23 },
      ]
    );

    expect(opportunity).not.toBeNull();
    expect(opportunity?.profit_margin).toBeCloseTo(0.05, 2);
  });

  test('should format opportunity with fee details', () => {
    const opportunity = detector.detectBasketOpportunities(
      'market-1',
      'Will Trump win?',
      [
        { id: 'yes', name: 'Yes', price: 0.47 },
        { id: 'no', name: 'No', price: 0.47 },
      ]
    );

    if (opportunity) {
      const formatted = detector.formatOpportunity(opportunity);
      expect(formatted).toContain('ARBITRAGE FOUND');
      expect(formatted).toContain('2.0% fee'); // Shows fee percentage
    }
  });

  test('should clamp fee between 0 and 1', () => {
    detector.setWinnerFee(1.5); // Try to set > 100%
    expect(detector.getWinnerFee()).toBe(1.0);

    detector.setWinnerFee(-0.1); // Try to set negative
    expect(detector.getWinnerFee()).toBe(0.0);
  });
});

