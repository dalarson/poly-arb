import fetch from 'node-fetch';
import { Logger } from '../utils/logger';

export interface CLOBMarketData {
  id: string;
  question: string;
  conditionId: string;
  slug: string;
  outcomes: string[];
  clobTokenIds: string[];
  outcomePrices: string[];
  active: boolean;
  closed: boolean;
  acceptingOrders: boolean;
  enableOrderBook: boolean;
  negRisk: boolean;
  liquidityNum: number;
  volumeNum: number;
}

interface GammaMarketRaw {
  id: string;
  question: string;
  conditionId: string;
  slug: string;
  outcomes: string;        // JSON-encoded string array
  clobTokenIds: string;    // JSON-encoded string array
  outcomePrices: string;   // JSON-encoded string array
  active: boolean;
  closed: boolean;
  acceptingOrders: boolean;
  enableOrderBook: boolean;
  negRisk: boolean;
  liquidityNum: number;
  volumeNum: number;
}

export class MarketFetcher {
  private logger: Logger;
  private baseUrl = 'https://gamma-api.polymarket.com/markets';

  constructor(logger: Logger) {
    this.logger = logger;
  }

  /**
   * Fetch active, open markets from the Gamma API.
   * Paginates with offset to collect enough tradeable markets.
   */
  async fetchMarkets(): Promise<CLOBMarketData[]> {
    const allMarkets: CLOBMarketData[] = [];
    const limit = 100;
    let offset = 0;
    const maxPages = 10;

    try {
      this.logger.info('Fetching markets from Polymarket Gamma API...');

      for (let page = 0; page < maxPages; page++) {
        const url =
          `${this.baseUrl}?limit=${limit}&offset=${offset}` +
          `&active=true&closed=false&order=volumeNum&ascending=false`;

        const response = await fetch(url);

        if (!response.ok) {
          throw new Error(`HTTP ${response.status}: ${response.statusText}`);
        }

        const raw = (await response.json()) as GammaMarketRaw[];

        if (!raw || raw.length === 0) break;

        for (const m of raw) {
          if (!m.acceptingOrders || !m.enableOrderBook) continue;

          let outcomes: string[];
          let tokenIds: string[];
          let prices: string[];
          try {
            outcomes = JSON.parse(m.outcomes);
            tokenIds = JSON.parse(m.clobTokenIds);
            prices = JSON.parse(m.outcomePrices);
          } catch {
            this.logger.warn(`Skipping market ${m.id}: failed to parse outcomes/tokens`);
            continue;
          }

          if (outcomes.length < 2 || tokenIds.length !== outcomes.length) continue;

          allMarkets.push({
            id: m.id,
            question: m.question,
            conditionId: m.conditionId,
            slug: m.slug,
            outcomes,
            clobTokenIds: tokenIds,
            outcomePrices: prices,
            active: m.active,
            closed: m.closed,
            acceptingOrders: m.acceptingOrders,
            enableOrderBook: m.enableOrderBook,
            negRisk: m.negRisk,
            liquidityNum: m.liquidityNum,
            volumeNum: m.volumeNum,
          });
        }

        this.logger.info(
          `Page ${page + 1}: ${raw.length} returned, ${allMarkets.length} tradeable so far`
        );

        if (raw.length < limit) break;
        offset += limit;
      }

      this.logger.info(`Fetched ${allMarkets.length} active tradeable markets`);
      return allMarkets;
    } catch (error) {
      this.logger.error(`Failed to fetch markets: ${error}`);
      return [];
    }
  }

  /**
   * Map markets to asset_id structure for basket detection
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
      id: m.conditionId,
      question: m.question,
      outcomes: m.outcomes,
    }));
  }
}
