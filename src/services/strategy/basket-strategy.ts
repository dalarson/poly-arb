import { Strategy, StrategyContext, TradeSignal, TradeLeg } from './strategy';
import { OrderbookManager } from '../orderbook';
import { BasketArbitrageDetector } from '../basket-detector';
import { Logger } from '../../utils/logger';

export class BasketStrategy implements Strategy {
  readonly name = 'basket-arb';
  private detector: BasketArbitrageDetector;
  private orderbookManager: OrderbookManager;
  private logger: Logger;
  private defaultTradeSize: number;

  constructor(
    orderbookManager: OrderbookManager,
    logger: Logger,
    threshold: number,
    winnerFee: number,
    defaultTradeSize: number
  ) {
    this.orderbookManager = orderbookManager;
    this.logger = logger;
    this.detector = new BasketArbitrageDetector(orderbookManager, logger, threshold, winnerFee);
    this.defaultTradeSize = defaultTradeSize;
  }

  scan(context: StrategyContext): TradeSignal[] {
    const marketMap = this.detector.buildMarketMap(context.marketConfigs);

    if (marketMap.size === 0) {
      this.logger.debug(`No markets with orderbook data (${context.marketConfigs.length} configured, 0 with prices)`);
    } else {
      this.logger.debug(`Scanning ${marketMap.size}/${context.marketConfigs.length} markets with orderbook data`);
    }

    const opportunities = this.detector.scanAllMarkets(marketMap);

    return opportunities.map((opp) => {
      const legs: TradeLeg[] = opp.outcomes.map((outcome) => {
        // Use ask price for buying (what we actually pay)
        const askPrice = this.orderbookManager.getBestAsk(outcome.id);
        const price = askPrice ?? outcome.price;

        return {
          asset_id: outcome.id,
          outcome: outcome.name,
          side: 'buy' as const,
          price,
          size: this.defaultTradeSize,
        };
      });

      const basketPrice = legs.reduce((sum, leg) => sum + leg.price, 0);

      return {
        strategy: this.name,
        market_id: opp.market_id,
        question: opp.question,
        legs,
        basket_price: basketPrice,
        expected_profit: opp.profit_margin * this.defaultTradeSize,
        profit_margin: opp.profit_margin,
        timestamp: opp.timestamp,
      };
    });
  }

  formatOpportunity(signal: TradeSignal): string {
    return this.detector.formatOpportunity({
      market_id: signal.market_id,
      question: signal.question,
      basket_price: signal.basket_price,
      profit_margin: signal.profit_margin,
      outcomes: signal.legs.map((l) => ({ id: l.asset_id, name: l.outcome, price: l.price })),
      timestamp: signal.timestamp,
    });
  }
}
