import { CLOBClient } from './services/clob-client';
import { OrderbookManager } from './services/orderbook';
import { BasketArbitrageDetector } from './services/basket-detector';
import { MarketFetcher } from './services/market-fetcher';
import { Logger } from './utils/logger';
import { CLOBMessage } from './types/polymarket';

// Polymarket CLOB WebSocket endpoint
const POLYMARKET_CLOB_URLS = [
  'wss://ws-subscriptions-clob.polymarket.com/ws/market',
];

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
      url: POLYMARKET_CLOB_URLS[0],
      urls: POLYMARKET_CLOB_URLS,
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
    logger.info('🔍 Scanning Polymarket for basket arbitrage opportunities...');
    const markets = await fetcher.fetchMarkets();

    if (markets.length === 0) {
      logger.error('Could not fetch active markets from Polymarket API');
      logger.info('\nTroubleshooting:');
      logger.info('- Check internet connection');
      logger.info('- Try again in a moment (API may be rate limited)');
      logger.info('- Or provide manual asset IDs: npm run dev -- 0x1234abcd');
      process.exit(1);
    }

    // Build market configs for ALL markets (scan all!)
    // Take top N to avoid overload, but this scans many markets
    const maxMarkets = Math.min(50, markets.length);
    marketConfigs = markets.slice(0, maxMarkets).map((m) => ({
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

    // Flatten all assets from all markets for subscription
    subscriptionAssets = marketConfigs.flatMap(market => Object.values(market.asset_ids));
    logger.info(`📊 Monitoring ${marketConfigs.length} markets (${subscriptionAssets.length} assets) for arbitrage...`);
  } else {
    // Manual asset IDs provided
    subscriptionAssets = assetIds;
  }

  if (subscriptionAssets.length === 0) {
    logger.error('No assets to subscribe to');
    logger.info('Usage: npm run dev -- <asset_id_1> <asset_id_2>');
    process.exit(1);
  }

  logger.info(`🔗 Subscribing to ${subscriptionAssets.length} assets...`);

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
      logger.info(`✓ Subscribed to: ${message.asset_ids.slice(0, 3).join(', ')}...`);
    }
  });

  try {
    // Connect to CLOB WebSocket
    await clobClient.connect();
    logger.info('✓ Connected to Polymarket CLOB WebSocket');

    // Subscribe to assets
    clobClient.subscribe(subscriptionAssets);

    // Diagnostic: Check if we're receiving any messages
    let messagesSeen = 0;
    const startTime = Date.now();
    clobClient.onMessage('diagnostic', (msg: any) => {
      messagesSeen++;
    });

    // Log periodic status
    let firstStatusLog = true;
    setInterval(() => {
      if (clobClient.isConnected()) {
        const orderbooks = orderbookManager.getAllOrderbooks();
        const timeSinceStart = Math.round((Date.now() - startTime) / 1000);
        
        if (firstStatusLog && orderbooks.length === 0 && messagesSeen === 0 && timeSinceStart > 5) {
          logger.warn(`\n⚠️  No orderbook data received after ${timeSinceStart}s`);
          logger.warn(`   Messages received: ${messagesSeen}`);
          logger.warn(`   This suggests the subscription format may not match Polymarket's API`);
          logger.info(`   Try: DEBUG_MESSAGES=true npm run dev`);
          logger.info(`   to see what messages are being received\n`);
          firstStatusLog = false;
        }
        
        logger.info(`Status: ${orderbooks.length} orderbooks active (${timeSinceStart}s elapsed, ${messagesSeen} messages)`);
      }
    }, 30000);

    // Handle graceful shutdown
    process.on('SIGINT', () => {
      logger.info('\n📊 Shutting down...');
      clobClient.disconnect();
      process.exit(0);
    });
  } catch (error) {
    logger.error(`\n❌ Failed to start bot: ${error}`);
    logger.error(`\n🔍 WebSocket Connection Troubleshooting:`);
    logger.error(`Tried endpoints:`);
    POLYMARKET_CLOB_URLS.forEach((url, i) => {
      logger.error(`  ${i + 1}. ${url}`);
    });
    logger.error(`\n💡 If all endpoints failed, check:`);
    logger.error(`  - Your internet connection`);
    logger.error(`  - Polymarket's official docs for current CLOB endpoint`);
    logger.error(`  - GitHub issues: github.com/polymarket/clob-api`);
    process.exit(1);
  }
}

main();
