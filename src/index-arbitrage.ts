import { CLOBClient } from './services/clob-client';
import { OrderbookManager } from './services/orderbook';
import { BasketArbitrageDetector } from './services/basket-detector';
import { MarketFetcher } from './services/market-fetcher';
import { Logger } from './utils/logger';
import { CLOBMessage } from './types/polymarket';

const POLYMARKET_CLOB_URL = 'wss://clob.polymarket.com/ws';

interface MarketConfig {
  id: string;
  question: string;
  asset_ids: { [outcome: string]: string };
}

async function main() {
  const logger = new Logger(process.env.DEBUG === 'true');

  // Parse command-line arguments for asset IDs or use auto-fetch
  const assetIds = process.argv.slice(2);
  const autoFetch = assetIds.includes('--auto-fetch') || assetIds.length === 0;

  logger.info('🚀 Polymarket Basket Arbitrage Bot Starting...');

  const clobClient = new CLOBClient(
    {
      url: POLYMARKET_CLOB_URL,
      reconnectAttempts: 10,
      reconnectDelay: 1000,
    },
    logger
  );

  const orderbookManager = new OrderbookManager(logger);
  // Polymarket charges ~2% fee on winning outcome
  const detector = new BasketArbitrageDetector(
    orderbookManager,
    logger,
    0.005, // 0.5% minimum profit threshold
    0.02   // 2% Polymarket winner's fee
  );
  const fetcher = new MarketFetcher(logger);

  let marketConfigs: MarketConfig[] = [];
  let subscriptionAssets: string[] = [];

  if (autoFetch) {
    logger.info('Fetching active markets from Polymarket...');
    const markets = await fetcher.fetchMarkets();

    if (markets.length === 0) {
      logger.error('No active markets found');
      process.exit(1);
    }

    // Build market configs with asset IDs from Polymarket data
    marketConfigs = markets.slice(0, 10).map((m) => ({
      id: m.conditionId,
      question: m.question,
      asset_ids: m.outcomes.reduce(
        (acc: { [outcome: string]: string }, outcome: string, idx: number) => {
          acc[outcome] = m.clobTokenIds[idx];
          return acc;
        },
        {} as { [outcome: string]: string }
      ),
    }));

    subscriptionAssets = Object.values(marketConfigs[0].asset_ids);
    logger.info(`Selected first market: "${marketConfigs[0].question}"`);
  } else {
    // Manual asset IDs provided
    subscriptionAssets = assetIds;
  }

  if (subscriptionAssets.length === 0) {
    logger.error('No assets to subscribe to');
    process.exit(1);
  }

  logger.info(`Subscribing to ${subscriptionAssets.length} assets...`);

  // Set up message handling
  clobClient.onMessage('orderbook-handler', (message: CLOBMessage) => {
    if (message.type === 'orderbook') {
      orderbookManager.updateOrderbook(message.data);

      // Check for basket arbitrage opportunities periodically
      if (Date.now() % 5000 < 100) {
        // Every ~5 seconds
        if (marketConfigs.length > 0) {
          const marketMap = detector.buildMarketMap(marketConfigs);
          const opportunities = detector.scanAllMarkets(marketMap);

          if (opportunities.length > 0) {
            logger.info('\n' + '='.repeat(60));
            for (const opp of opportunities) {
              console.log(detector.formatOpportunity(opp));
            }
            logger.info('='.repeat(60) + '\n');
          }
        }
      }
    } else if (message.type === 'error') {
      logger.error(`CLOB Error: ${message.message}`);
    } else if (message.type === 'subscribed') {
      logger.info(`✓ Subscribed to: ${message.asset_ids.join(', ')}`);
    }
  });

  try {
    // Connect to CLOB WebSocket
    await clobClient.connect();
    logger.info('✓ Connected to Polymarket CLOB WebSocket');

    // Subscribe to assets
    clobClient.subscribe(subscriptionAssets);

    // Log periodic status
    setInterval(() => {
      if (clobClient.isConnected()) {
        const orderbooks = orderbookManager.getAllOrderbooks();
        logger.info(`Status: ${orderbooks.length} orderbooks active`);
      }
    }, 30000);

    // Handle graceful shutdown
    process.on('SIGINT', () => {
      logger.info('\n📊 Shutting down...');
      clobClient.disconnect();
      process.exit(0);
    });
  } catch (error) {
    logger.error(`Failed to start bot: ${error}`);
    process.exit(1);
  }
}

main();
