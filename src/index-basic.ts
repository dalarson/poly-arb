import { CLOBClient } from './services/clob-client';
import { OrderbookManager } from './services/orderbook';
import { Logger } from './utils/logger';
import { CLOBMessage } from './types/polymarket';

const POLYMARKET_CLOB_URL = 'https://clob.polymarket.com'

async function main() {
  const logger = new Logger(process.env.DEBUG === 'true');

  // Parse command-line arguments for asset IDs
  const assetIds = process.argv.slice(2);

  if (assetIds.length === 0) {
    logger.error('No asset IDs provided. Usage: ts-node src/index.ts <asset_id_1> <asset_id_2> ...');
    process.exit(1);
  }

  // Validate asset IDs
  const validatedAssetIds = validateAssetIds(assetIds);
  if (validatedAssetIds.length === 0) {
    logger.error('No valid asset IDs provided');
    process.exit(1);
  }

  logger.info(`Starting Polymarket arbitrage bot for assets: ${validatedAssetIds.join(', ')}`);

  const clobClient = new CLOBClient(
    {
      url: POLYMARKET_CLOB_URL,
      reconnectAttempts: 10,
      reconnectDelay: 1000,
    },
    logger
  );

  const orderbookManager = new OrderbookManager(logger);

  // Set up message handling
  clobClient.onMessage('orderbook-handler', (message: CLOBMessage) => {
    if (message.type === 'orderbook') {
      orderbookManager.updateOrderbook(message.data);
    } else if (message.type === 'error') {
      logger.error(`CLOB Error: ${message.message}`);
    } else if (message.type === 'subscribed') {
      logger.info(`Subscribed to: ${message.asset_ids.join(', ')}`);
    } else if (message.type === 'unsubscribed') {
      logger.info(`Unsubscribed from: ${message.asset_ids.join(', ')}`);
    }
  });

  try {
    // Connect to CLOB WebSocket
    await clobClient.connect();
    logger.info('Successfully connected to CLOB');

    // Subscribe to asset markets
    clobClient.subscribe(validatedAssetIds);

    // Keep the process alive and periodically log orderbook state
    setInterval(() => {
      if (clobClient.isConnected()) {
        const orderbooks = orderbookManager.getAllOrderbooks();
        logger.info(`Active orderbooks: ${orderbooks.length}`);

        for (const assetId of validatedAssetIds) {
          const bid = orderbookManager.getBestBid(assetId);
          const ask = orderbookManager.getBestAsk(assetId);
          const spread = orderbookManager.getSpread(assetId);

          if (bid !== null && ask !== null) {
            logger.info(`${assetId} - Bid: ${bid.toFixed(4)}, Ask: ${ask.toFixed(4)}, Spread: ${spread?.toFixed(4)}`);
          }
        }
      }
    }, 5000);

    // Handle graceful shutdown
    process.on('SIGINT', () => {
      logger.info('Shutting down...');
      clobClient.disconnect();
      process.exit(0);
    });
  } catch (error) {
    logger.error(`Failed to start bot: ${error}`);
    process.exit(1);
  }
}

function validateAssetIds(assetIds: string[]): string[] {
  return assetIds.filter(id => {
    if (!/^[a-zA-Z0-9-]+$/.test(id)) {
      console.warn(`Invalid asset ID format: ${id}`);
      return false;
    }
    return true;
  });
}

main();
