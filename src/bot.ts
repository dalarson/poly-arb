import { CLOBClient } from './services/clob-client';
import { OrderbookManager } from './services/orderbook';
import { MarketFetcher } from './services/market-fetcher';
import { BasketStrategy } from './services/strategy/basket-strategy';
import { DryRunExecutor } from './services/execution/dry-run-executor';
import { PortfolioManager } from './services/portfolio/portfolio-manager';
import { AppDatabase } from './db/database';
import { TradesRepository } from './db/repositories/trades';
import { PositionsRepository } from './db/repositories/positions';
import { OpportunitiesRepository, PortfolioSnapshotsRepository, BotStateRepository } from './db/repositories/opportunities';
import { BotConfig, loadConfig, validateConfig } from './config/config';
import { loadEnvFile } from './config/env';
import { Logger } from './utils/logger';
import { CLOBMessage } from './types/polymarket';
import { TradeSignal, StrategyContext } from './services/strategy/strategy';
import { TradeExecutor } from './services/execution/executor';
import { createApiServer } from './api/server';
import { DashboardBroadcaster } from './api/dashboard-ws';
import type { Server } from 'http';

interface MarketConfig {
  id: string;
  question: string;
  asset_ids: { [outcome: string]: string };
}

export class Bot {
  private config: BotConfig;
  private logger: Logger;
  private db: AppDatabase;
  private clobClient: CLOBClient;
  private orderbookManager: OrderbookManager;
  private strategy: BasketStrategy;
  private executor: TradeExecutor;
  private portfolioManager: PortfolioManager;
  private fetcher: MarketFetcher;
  private marketConfigs: MarketConfig[] = [];
  private scanInterval: ReturnType<typeof setInterval> | null = null;
  private snapshotInterval: ReturnType<typeof setInterval> | null = null;
  private statusInterval: ReturnType<typeof setInterval> | null = null;
  private startedAt: number = 0;
  private apiServer: Server | null = null;
  private dashboardWs: DashboardBroadcaster | null = null;

  // Repos (exposed for API routes)
  tradesRepo: TradesRepository;
  positionsRepo: PositionsRepository;
  opportunitiesRepo: OpportunitiesRepository;
  snapshotsRepo: PortfolioSnapshotsRepository;
  botStateRepo: BotStateRepository;

  constructor(configOverrides: Partial<BotConfig> = {}) {
    loadEnvFile();
    this.config = loadConfig(configOverrides);

    const errors = validateConfig(this.config);
    if (errors.length > 0) {
      throw new Error(`Configuration errors:\n${errors.map((e) => `  - ${e}`).join('\n')}`);
    }

    this.logger = new Logger(process.env.DEBUG === 'true');
    this.db = new AppDatabase(this.config.database.path, this.logger.child('db'));

    // Initialize repositories
    this.tradesRepo = new TradesRepository(this.db.connection);
    this.positionsRepo = new PositionsRepository(this.db.connection);
    this.opportunitiesRepo = new OpportunitiesRepository(this.db.connection);
    this.snapshotsRepo = new PortfolioSnapshotsRepository(this.db.connection);
    this.botStateRepo = new BotStateRepository(this.db.connection);

    // Initialize services
    this.orderbookManager = new OrderbookManager(this.logger.child('orderbook'));
    this.fetcher = new MarketFetcher(this.logger.child('market-fetcher'));

    this.strategy = new BasketStrategy(
      this.orderbookManager,
      this.logger.child('strategy'),
      this.config.strategy.minProfitThreshold,
      this.config.strategy.winnerFee,
      this.config.execution.defaultTradeSize
    );

    this.executor = new DryRunExecutor(
      this.orderbookManager,
      this.tradesRepo,
      this.logger.child('executor')
    );

    this.portfolioManager = new PortfolioManager(
      this.positionsRepo,
      this.opportunitiesRepo,
      this.snapshotsRepo,
      this.tradesRepo,
      this.config,
      this.logger.child('portfolio')
    );

    this.clobClient = new CLOBClient(
      {
        url: this.config.polymarket.clobWsUrl,
        urls: [this.config.polymarket.clobWsUrl],
        reconnectAttempts: 10,
        reconnectDelay: 1000,
      },
      this.logger.child('clob-ws')
    );
  }

  async start(): Promise<void> {
    this.startedAt = Date.now();
    this.logger.info(`🚀 Polymarket Arbitrage Bot Starting (${this.config.mode} mode)...`);

    // Start API server + dashboard WebSocket
    this.apiServer = createApiServer(this, this.config, this.logger);
    this.dashboardWs = new DashboardBroadcaster(this.apiServer, this, this.logger);

    // Fetch markets
    this.logger.info('🔍 Scanning Polymarket for basket arbitrage opportunities...');
    const markets = await this.fetcher.fetchMarkets();

    if (markets.length === 0) {
      this.logger.error('Could not fetch active markets from Polymarket API');
      process.exit(1);
    }

    const maxMarkets = Math.min(this.config.strategy.maxMarketsMonitored, markets.length);
    this.marketConfigs = markets.slice(0, maxMarkets).map((m) => ({
      id: m.condition_id,
      question: m.question,
      asset_ids: m.tokens.reduce(
        (acc, token, idx) => {
          acc[token.outcome] = m.condition_id + '-' + idx;
          return acc;
        },
        {} as { [outcome: string]: string }
      ),
    }));

    const subscriptionAssets = this.marketConfigs.flatMap((m) => Object.values(m.asset_ids));
    this.logger.info(`📊 Monitoring ${this.marketConfigs.length} markets (${subscriptionAssets.length} assets)`);

    // Set up orderbook message handling
    this.clobClient.onMessage('orderbook-handler', (message: CLOBMessage) => {
      if (message.type === 'orderbook') {
        this.orderbookManager.updateOrderbook(message.data);
      } else if (message.type === 'error') {
        this.logger.error(`CLOB Error: ${message.message}`);
      }
    });

    // Connect and subscribe
    try {
      await this.clobClient.connect();
      this.logger.info('✓ Connected to Polymarket CLOB WebSocket');
    } catch (error) {
      this.logger.error(`Failed to connect to CLOB WebSocket: ${error}`);
    }
    this.clobClient.subscribe(subscriptionAssets);

    // Start scan loop
    this.scanInterval = setInterval(() => this.scanAndExecute(), this.config.strategy.scanIntervalMs);

    // Portfolio snapshots every 5 minutes
    this.snapshotsRepo.insert({
      total_balance: this.config.execution.maxTotalExposure,
      deployed: 0,
      available: this.config.execution.maxTotalExposure,
    });
    this.snapshotInterval = setInterval(() => this.portfolioManager.takeSnapshot(), 5 * 60 * 1000);

    // Status logging every 30 seconds
    this.statusInterval = setInterval(() => this.logStatus(), 30000);

    this.botStateRepo.set('started_at', new Date(this.startedAt).toISOString());
    this.botStateRepo.set('mode', this.config.mode);

    // Graceful shutdown
    process.on('SIGINT', () => this.shutdown());
    process.on('SIGTERM', () => this.shutdown());

    this.logger.info(`✅ Bot running. API at http://localhost:${this.config.api.port}`);
  }

  private scanAndExecute(): void {
    if (this.marketConfigs.length === 0) {
      this.logger.warn('No market configs loaded — skipping scan');
      return;
    }

    const context: StrategyContext = { marketConfigs: this.marketConfigs };

    try {
      const signals = this.strategy.scan(context);

      if (signals.length > 0) {
        this.logger.info(`🔔 Scan found ${signals.length} arbitrage signal(s)`);
      }

      for (const signal of signals) {
        this.handleSignal(signal);
      }
    } catch (error) {
      this.logger.error(`Scan cycle failed: ${error}`);
    }

    // Push real-time update to dashboard clients
    this.dashboardWs?.broadcastSnapshot();
  }

  private async handleSignal(signal: TradeSignal): Promise<void> {
    // Check risk limits
    const check = this.portfolioManager.checkLimits(signal);

    if (!check.approved) {
      this.logger.info(`⏭️  Skipping opportunity: ${check.reason}`);
      this.portfolioManager.logOpportunity(signal, false);
      return;
    }

    this.logger.info('\n' + '='.repeat(60));
    this.logger.info(this.strategy.formatOpportunity(signal));
    this.logger.info('='.repeat(60));

    try {
      const result = await this.executor.executeTrade(signal);
      this.portfolioManager.updatePositions(result);
      this.portfolioManager.logOpportunity(signal, true, result.tradeId);

      if (result.status === 'filled') {
        this.logger.info(`✅ Trade #${result.tradeId} executed successfully`);
      } else {
        this.logger.warn(`⚠️  Trade #${result.tradeId} status: ${result.status}`);
      }
    } catch (error) {
      this.logger.error(`❌ Trade execution failed: ${error}`);
      this.portfolioManager.logOpportunity(signal, false);
    }
  }

  private logStatus(): void {
    const orderbooks = this.orderbookManager.getAllOrderbooks();
    const state = this.portfolioManager.getState();
    const uptime = Math.round((Date.now() - this.startedAt) / 1000);

    this.logger.info(
      `[Status] ${this.config.mode} | ${orderbooks.length} orderbooks | ` +
      `balance: $${state.totalBalance.toFixed(2)} | deployed: $${state.deployed.toFixed(2)} | ` +
      `P&L: $${state.realizedPnl.toFixed(2)} | uptime: ${uptime}s`
    );
  }

  getUptime(): number {
    return this.startedAt > 0 ? Date.now() - this.startedAt : 0;
  }

  getMode(): string {
    return this.config.mode;
  }

  getOrderbookCount(): number {
    return this.orderbookManager.getAllOrderbooks().length;
  }

  isWsConnected(): boolean {
    return this.clobClient.isConnected();
  }

  getPortfolioState() {
    return this.portfolioManager.getState();
  }

  getMarketCount(): number {
    return this.marketConfigs.length;
  }

  shutdown(): void {
    this.logger.info('\n📊 Shutting down...');

    if (this.scanInterval) clearInterval(this.scanInterval);
    if (this.snapshotInterval) clearInterval(this.snapshotInterval);
    if (this.statusInterval) clearInterval(this.statusInterval);

    this.portfolioManager.takeSnapshot();
    this.clobClient.disconnect();

    if (this.apiServer) {
      this.apiServer.close();
    }
    if (this.dashboardWs) {
      this.dashboardWs.close();
    }

    this.db.close();
    this.logger.info('👋 Bot stopped');
    process.exit(0);
  }
}

// CLI entry point
if (require.main === module) {
  const args = process.argv.slice(2);
  const isLive = args.includes('--live');

  const bot = new Bot({ mode: isLive ? 'live' : 'dry-run' });
  bot.start().catch((error) => {
    console.error('Fatal error:', error);
    process.exit(1);
  });
}
