import { OrderbookManager } from './orderbook';
import { BasketOpportunity, MarketOutcome } from '../types/arbitrage';
import { Logger } from '../utils/logger';

export class BasketArbitrageDetector {
  private orderbookManager: OrderbookManager;
  private logger: Logger;
  private basketThreshold: number; // Minimum profit threshold (default: 0.5%)
  private winnerFee: number; // Polymarket winner's fee (default: 2%)

  constructor(
    orderbookManager: OrderbookManager,
    logger: Logger,
    threshold: number = 0.005,
    winnerFee: number = 0.02
  ) {
    this.orderbookManager = orderbookManager;
    this.logger = logger;
    this.basketThreshold = threshold;
    this.winnerFee = Math.max(0, Math.min(1, winnerFee)); // Clamp between 0-100%
  }

  /**
   * Detect arbitrage opportunities in a basket of mutually exclusive outcomes
   * For outcomes that should sum to 1.0 (like YES/NO), if they sum to < 1.0,
   * there's an arbitrage opportunity (buy all outcomes, guarantee profit)
   * 
   * Formula:
   * 1. Basket cost = sum of all outcome prices
   * 2. Resolution value = $1.00 * (1 - winner_fee)
   * 3. Profit = resolution_value - basket_cost
   */
  detectBasketOpportunities(
    marketId: string,
    question: string,
    outcomes: MarketOutcome[]
  ): BasketOpportunity | null {
    if (outcomes.length === 0) {
      return null;
    }

    // Calculate basket price (sum of all outcome prices)
    const basketPrice = outcomes.reduce((sum, outcome) => sum + outcome.price, 0);

    // Calculate resolution value after Polymarket's winner fee
    const resolutionValue = 1.0 * (1 - this.winnerFee);

    // Calculate actual profit margin accounting for fee
    const profitMargin = resolutionValue - basketPrice;

    const priceStr = outcomes.map((o) => `${o.name}=$${o.price.toFixed(4)}`).join(', ');

    // Only report if profitable above threshold
    if (profitMargin > this.basketThreshold) {
      this.logger.info(
        `✅ Opportunity: "${question}" | ${priceStr} | basket=$${basketPrice.toFixed(4)} | margin=${(profitMargin * 100).toFixed(2)}% (threshold=${(this.basketThreshold * 100).toFixed(2)}%)`
      );
      return {
        market_id: marketId,
        question,
        basket_price: basketPrice,
        profit_margin: profitMargin,
        outcomes,
        timestamp: Date.now(),
      };
    }

    const reason = profitMargin <= 0
      ? `basket overpriced (loss of ${(profitMargin * -100).toFixed(2)}%)`
      : `margin ${(profitMargin * 100).toFixed(2)}% < threshold ${(this.basketThreshold * 100).toFixed(2)}%`;

    this.logger.debug(
      `❌ No arb: "${question}" | ${priceStr} | basket=$${basketPrice.toFixed(4)} | ${reason}`
    );

    return null;
  }

  /**
   * Check all orderbooks for basket arbitrage
   * Assumes outcomes in each market are mutually exclusive (sum should be 1.0)
   */
  scanAllMarkets(
    marketMap: Map<string, { question: string; outcomes: MarketOutcome[] }>
  ): BasketOpportunity[] {
    const opportunities: BasketOpportunity[] = [];

    for (const [marketId, market] of marketMap.entries()) {
      const opportunity = this.detectBasketOpportunities(marketId, market.question, market.outcomes);
      if (opportunity) {
        opportunities.push(opportunity);
      }
    }

    return opportunities;
  }

  /**
   * Build market map from orderbook data
   * Matches asset_ids to market outcomes
   */
  buildMarketMap(
    markets: Array<{
      id: string;
      question: string;
      asset_ids: { [outcome: string]: string };
    }>
  ): Map<string, { question: string; outcomes: MarketOutcome[] }> {
    const marketMap = new Map<string, { question: string; outcomes: MarketOutcome[] }>();

    for (const market of markets) {
      const outcomes: MarketOutcome[] = [];
      const missing: string[] = [];

      for (const [outcomeName, assetId] of Object.entries(market.asset_ids)) {
        const price = this.orderbookManager.getMidPrice(assetId);
        if (price !== null) {
          outcomes.push({
            id: assetId,
            name: outcomeName,
            price,
          });
        } else {
          missing.push(outcomeName);
        }
      }

      const totalOutcomes = Object.keys(market.asset_ids).length;
      if (outcomes.length === totalOutcomes) {
        marketMap.set(market.id, {
          question: market.question,
          outcomes,
        });
      } else if (outcomes.length > 0) {
        this.logger.debug(
          `⏭️ Partial data: "${market.question}" — have ${outcomes.length}/${totalOutcomes} prices, missing: ${missing.join(', ')}`
        );
      }
    }

    return marketMap;
  }

  /**
   * Format opportunity for display
   */
  formatOpportunity(opp: BasketOpportunity): string {
    const outcomeStrs = opp.outcomes.map((o) => `${o.name}: ${o.price.toFixed(4)}`).join(' | ');
    const resolutionValue = (1.0 * (1 - this.winnerFee)).toFixed(4);
    return (
      `🎯 ARBITRAGE FOUND\n` +
      `   Market: ${opp.question}\n` +
      `   Outcomes: ${outcomeStrs}\n` +
      `   Basket Cost: ${opp.basket_price.toFixed(4)}\n` +
      `   Resolution Value (after ${(this.winnerFee * 100).toFixed(1)}% fee): ${resolutionValue}\n` +
      `   Profit Margin: ${(opp.profit_margin * 100).toFixed(2)}%\n`
    );
  }

  setThreshold(threshold: number): void {
    this.basketThreshold = Math.max(0, Math.min(1, threshold));
  }

  setWinnerFee(fee: number): void {
    this.winnerFee = Math.max(0, Math.min(1, fee));
  }

  getWinnerFee(): number {
    return this.winnerFee;
  }

  getThreshold(): number {
    return this.basketThreshold;
  }
}
