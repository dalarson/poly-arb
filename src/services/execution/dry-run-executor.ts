import { TradeExecutor, TradeResult, LegFill } from './executor';
import { TradeSignal } from '../strategy/strategy';
import { OrderbookManager } from '../orderbook';
import { TradesRepository } from '../../db/repositories/trades';
import { Logger } from '../../utils/logger';

export class DryRunExecutor implements TradeExecutor {
  private orderbookManager: OrderbookManager;
  private tradesRepo: TradesRepository;
  private logger: Logger;

  constructor(
    orderbookManager: OrderbookManager,
    tradesRepo: TradesRepository,
    logger: Logger
  ) {
    this.orderbookManager = orderbookManager;
    this.tradesRepo = tradesRepo;
    this.logger = logger;
  }

  getMode(): 'live' | 'dry-run' {
    return 'dry-run';
  }

  async executeTrade(signal: TradeSignal): Promise<TradeResult> {
    this.logger.info(`[DRY-RUN] Executing ${signal.strategy} trade on "${signal.question}"`);

    const fills: LegFill[] = [];
    let totalCost = 0;

    for (const leg of signal.legs) {
      // Simulate fill at current best ask (for buys)
      const fillPrice = leg.side === 'buy'
        ? (this.orderbookManager.getBestAsk(leg.asset_id) ?? leg.price)
        : (this.orderbookManager.getBestBid(leg.asset_id) ?? leg.price);

      const fill: LegFill = {
        asset_id: leg.asset_id,
        outcome: leg.outcome,
        side: leg.side,
        requested_price: leg.price,
        fill_price: fillPrice,
        requested_size: leg.size,
        fill_size: leg.size,
        order_id: `dry-run-${Date.now()}-${leg.asset_id}`,
      };

      fills.push(fill);
      totalCost += fillPrice * leg.size;

      this.logger.info(
        `  [DRY-RUN] ${leg.side.toUpperCase()} ${leg.outcome}: ` +
        `${leg.size} @ ${fillPrice.toFixed(4)} (requested ${leg.price.toFixed(4)})`
      );
    }

    // Persist to DB
    const tradeId = this.tradesRepo.insert({
      market_id: signal.market_id,
      question: signal.question,
      mode: 'dry-run',
      legs: fills.map((f) => ({
        asset_id: f.asset_id,
        side: f.side,
        price: f.requested_price,
        size: f.requested_size,
        order_id: f.order_id,
        fill_price: f.fill_price,
        fill_size: f.fill_size,
      })),
      basket_cost: totalCost,
      expected_profit: signal.expected_profit,
    });

    this.tradesRepo.updateStatus(tradeId, 'filled');

    this.logger.info(
      `[DRY-RUN] Trade #${tradeId} filled: basket cost $${totalCost.toFixed(4)}, ` +
      `expected profit $${signal.expected_profit.toFixed(4)}`
    );

    return {
      tradeId,
      signal,
      status: 'filled',
      fills,
      totalCost,
      timestamp: Date.now(),
    };
  }
}
