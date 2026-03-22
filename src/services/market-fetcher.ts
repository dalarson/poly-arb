import fetch from 'node-fetch';
import { Logger } from '../utils/logger';

export interface CLOBMarketData {
  id: string;
  question_id: string;
  condition_id: string;
  question: string;
  tokens: Array<{
    outcome: string;
  }>;
  active: boolean;
  enable_order_book: boolean;
}

export class MarketFetcher {
  private logger: Logger;
  private cacheUrl = 'https://clob.polymarket.com/markets';

  constructor(logger: Logger) {
    this.logger = logger;
  }

  /**
   * Fetch all active markets from Polymarket CLOB
   */
  async fetchMarkets(): Promise<CLOBMarketData[]> {
    try {
      this.logger.info('Fetching markets from Polymarket CLOB...');
      const response = await fetch(this.cacheUrl);

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }

      const data = (await response.json()) as { data: CLOBMarketData[] };

      // Filter to active markets (orderbook_enabled filter is not reliable)
      // Only get markets with at least 2 outcomes (for basket arbitrage)
      const activeMarkets = data.data.filter((m) => m.active && m.tokens && m.tokens.length >= 2);

      this.logger.info(`Fetched ${activeMarkets.length} active markets`);
      return activeMarkets;
    } catch (error) {
      this.logger.error(`Failed to fetch markets: ${error}`);
      return [];
    }
  }

  /**
   * Map markets to asset_id structure for basket detection
   * Polymarket CLOB returns tokenId, not asset_id directly
   * We need to extract from market data
   */
  async fetchMarketsWithAssetIds(): Promise<
    Array<{
      id: string;
      question: string;
      outcomes: string[];
    }>
  > {
    const markets = await this.fetchMarkets();

    return markets.map((m) => ({
      id: m.condition_id,
      question: m.question,
      outcomes: m.tokens.map((t) => t.outcome),
    }));
  }
}
