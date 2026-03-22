import { TradeResult } from '../execution/executor';
import { TradeSignal } from '../strategy/strategy';
import { PositionsRepository } from '../../db/repositories/positions';
import { OpportunitiesRepository, PortfolioSnapshotsRepository } from '../../db/repositories/opportunities';
import { TradesRepository } from '../../db/repositories/trades';
import { BotConfig } from '../../config/config';
import { Logger } from '../../utils/logger';

export interface PortfolioState {
  totalBalance: number;
  deployed: number;
  available: number;
  unrealizedPnl: number;
  realizedPnl: number;
}

export class PortfolioManager {
  private positionsRepo: PositionsRepository;
  private opportunitiesRepo: OpportunitiesRepository;
  private snapshotsRepo: PortfolioSnapshotsRepository;
  private tradesRepo: TradesRepository;
  private config: BotConfig;
  private logger: Logger;
  private startingBalance: number;

  constructor(
    positionsRepo: PositionsRepository,
    opportunitiesRepo: OpportunitiesRepository,
    snapshotsRepo: PortfolioSnapshotsRepository,
    tradesRepo: TradesRepository,
    config: BotConfig,
    logger: Logger
  ) {
    this.positionsRepo = positionsRepo;
    this.opportunitiesRepo = opportunitiesRepo;
    this.snapshotsRepo = snapshotsRepo;
    this.tradesRepo = tradesRepo;
    this.config = config;
    this.logger = logger;

    // Initialize starting balance from last snapshot or config
    const lastSnapshot = this.snapshotsRepo.getLatest();
    this.startingBalance = lastSnapshot?.total_balance ?? config.execution.maxTotalExposure;
  }

  checkLimits(signal: TradeSignal): { approved: boolean; reason?: string } {
    const deployed = this.positionsRepo.getTotalDeployed();
    const tradeCost = signal.legs.reduce((sum, leg) => sum + leg.price * leg.size, 0);

    // Check total exposure
    if (deployed + tradeCost > this.config.execution.maxTotalExposure) {
      return {
        approved: false,
        reason: `Would exceed max total exposure: $${deployed.toFixed(2)} + $${tradeCost.toFixed(2)} > $${this.config.execution.maxTotalExposure}`,
      };
    }

    // Check per-market position size
    const marketPositions = this.positionsRepo.getByMarketId(signal.market_id);
    const existingMarketExposure = marketPositions.reduce((sum, p) => sum + p.cost_basis, 0);
    if (existingMarketExposure + tradeCost > this.config.execution.maxPositionSize) {
      return {
        approved: false,
        reason: `Would exceed max position size for market: $${existingMarketExposure.toFixed(2)} + $${tradeCost.toFixed(2)} > $${this.config.execution.maxPositionSize}`,
      };
    }

    return { approved: true };
  }

  logOpportunity(signal: TradeSignal, actedOn: boolean, tradeId?: number): void {
    this.opportunitiesRepo.insert({
      market_id: signal.market_id,
      question: signal.question,
      basket_price: signal.basket_price,
      profit_margin: signal.profit_margin,
      outcomes: signal.legs.map((l) => ({ id: l.asset_id, name: l.outcome, price: l.price })),
      acted_on: actedOn,
      trade_id: tradeId,
    });
  }

  updatePositions(result: TradeResult): void {
    for (const fill of result.fills) {
      const existing = this.positionsRepo.getByAssetId(fill.asset_id);

      if (existing && existing.size > 0) {
        // Update existing position
        const newSize = existing.size + fill.fill_size;
        const newCostBasis = existing.cost_basis + fill.fill_price * fill.fill_size;
        const newAvgPrice = newCostBasis / newSize;

        this.positionsRepo.upsert({
          asset_id: fill.asset_id,
          market_id: result.signal.market_id,
          outcome: fill.outcome,
          side: fill.side,
          size: newSize,
          avg_price: newAvgPrice,
          cost_basis: newCostBasis,
        });
      } else {
        // New position
        this.positionsRepo.upsert({
          asset_id: fill.asset_id,
          market_id: result.signal.market_id,
          outcome: fill.outcome,
          side: fill.side,
          size: fill.fill_size,
          avg_price: fill.fill_price,
          cost_basis: fill.fill_price * fill.fill_size,
        });
      }
    }
  }

  getState(): PortfolioState {
    const deployed = this.positionsRepo.getTotalDeployed();
    const unrealizedPnl = this.positionsRepo.getTotalUnrealizedPnl();
    const stats = this.tradesRepo.getStats();

    const totalBalance = this.startingBalance + stats.total_realized_pnl + unrealizedPnl;
    const available = totalBalance - deployed;

    return {
      totalBalance,
      deployed,
      available,
      unrealizedPnl,
      realizedPnl: stats.total_realized_pnl,
    };
  }

  takeSnapshot(): void {
    const state = this.getState();
    this.snapshotsRepo.insert({
      total_balance: state.totalBalance,
      deployed: state.deployed,
      available: state.available,
      unrealized_pnl: state.unrealizedPnl,
      realized_pnl: state.realizedPnl,
    });
    this.logger.debug(
      `Portfolio snapshot: balance=$${state.totalBalance.toFixed(2)}, deployed=$${state.deployed.toFixed(2)}`
    );
  }
}
