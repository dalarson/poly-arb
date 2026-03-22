export interface BotConfig {
  mode: 'live' | 'dry-run';
  polymarket: {
    apiKey: string;
    apiSecret: string;
    passphrase: string;
    walletAddress: string;
    clobHttpUrl: string;
    clobWsUrl: string;
  };
  strategy: {
    minProfitThreshold: number;
    winnerFee: number;
    maxMarketsMonitored: number;
    scanIntervalMs: number;
  };
  execution: {
    defaultTradeSize: number;
    maxPositionSize: number;
    maxTotalExposure: number;
    slippageToleranceBps: number;
    maxRetries: number;
  };
  database: {
    path: string;
  };
  api: {
    port: number;
    corsOrigins: string[];
  };
}

const defaults: BotConfig = {
  mode: 'dry-run',
  polymarket: {
    apiKey: '',
    apiSecret: '',
    passphrase: '',
    walletAddress: '',
    clobHttpUrl: 'https://clob.polymarket.com',
    clobWsUrl: 'wss://ws-subscriptions-clob.polymarket.com/ws/market',
  },
  strategy: {
    minProfitThreshold: 0.005,
    winnerFee: 0.02,
    maxMarketsMonitored: 50,
    scanIntervalMs: 5000,
  },
  execution: {
    defaultTradeSize: 10,
    maxPositionSize: 100,
    maxTotalExposure: 500,
    slippageToleranceBps: 50,
    maxRetries: 3,
  },
  database: {
    path: './data/poly-arb.db',
  },
  api: {
    port: 3001,
    corsOrigins: ['http://localhost:5173'],
  },
};

export function loadConfig(overrides: Partial<BotConfig> = {}): BotConfig {
  const env = process.env;

  const config: BotConfig = {
    mode: (env.BOT_MODE as BotConfig['mode']) || overrides.mode || defaults.mode,
    polymarket: {
      apiKey: env.POLYMARKET_API_KEY || defaults.polymarket.apiKey,
      apiSecret: env.POLYMARKET_API_SECRET || defaults.polymarket.apiSecret,
      passphrase: env.POLYMARKET_PASSPHRASE || defaults.polymarket.passphrase,
      walletAddress: env.POLYMARKET_WALLET_ADDRESS || defaults.polymarket.walletAddress,
      clobHttpUrl: env.POLYMARKET_CLOB_HTTP_URL || defaults.polymarket.clobHttpUrl,
      clobWsUrl: env.POLYMARKET_CLOB_WS_URL || defaults.polymarket.clobWsUrl,
    },
    strategy: {
      minProfitThreshold: parseFloat(env.MIN_PROFIT_THRESHOLD || '') || overrides.strategy?.minProfitThreshold || defaults.strategy.minProfitThreshold,
      winnerFee: parseFloat(env.WINNER_FEE || '') || overrides.strategy?.winnerFee || defaults.strategy.winnerFee,
      maxMarketsMonitored: parseInt(env.MAX_MARKETS_MONITORED || '', 10) || overrides.strategy?.maxMarketsMonitored || defaults.strategy.maxMarketsMonitored,
      scanIntervalMs: parseInt(env.SCAN_INTERVAL_MS || '', 10) || overrides.strategy?.scanIntervalMs || defaults.strategy.scanIntervalMs,
    },
    execution: {
      defaultTradeSize: parseFloat(env.DEFAULT_TRADE_SIZE || '') || overrides.execution?.defaultTradeSize || defaults.execution.defaultTradeSize,
      maxPositionSize: parseFloat(env.MAX_POSITION_SIZE || '') || overrides.execution?.maxPositionSize || defaults.execution.maxPositionSize,
      maxTotalExposure: parseFloat(env.MAX_TOTAL_EXPOSURE || '') || overrides.execution?.maxTotalExposure || defaults.execution.maxTotalExposure,
      slippageToleranceBps: parseInt(env.SLIPPAGE_TOLERANCE_BPS || '', 10) || overrides.execution?.slippageToleranceBps || defaults.execution.slippageToleranceBps,
      maxRetries: parseInt(env.MAX_RETRIES || '', 10) || overrides.execution?.maxRetries || defaults.execution.maxRetries,
    },
    database: {
      path: env.DATABASE_PATH || overrides.database?.path || defaults.database.path,
    },
    api: {
      port: parseInt(env.API_PORT || '', 10) || overrides.api?.port || defaults.api.port,
      corsOrigins: env.CORS_ORIGINS ? env.CORS_ORIGINS.split(',') : overrides.api?.corsOrigins || defaults.api.corsOrigins,
    },
  };

  return config;
}

export function validateConfig(config: BotConfig): string[] {
  const errors: string[] = [];

  if (config.mode === 'live') {
    if (!config.polymarket.apiKey) errors.push('POLYMARKET_API_KEY is required for live mode');
    if (!config.polymarket.apiSecret) errors.push('POLYMARKET_API_SECRET is required for live mode');
    if (!config.polymarket.passphrase) errors.push('POLYMARKET_PASSPHRASE is required for live mode');
    if (!config.polymarket.walletAddress) errors.push('POLYMARKET_WALLET_ADDRESS is required for live mode');
  }

  if (config.strategy.minProfitThreshold < 0 || config.strategy.minProfitThreshold > 1) {
    errors.push('MIN_PROFIT_THRESHOLD must be between 0 and 1');
  }
  if (config.strategy.winnerFee < 0 || config.strategy.winnerFee > 1) {
    errors.push('WINNER_FEE must be between 0 and 1');
  }
  if (config.execution.defaultTradeSize <= 0) {
    errors.push('DEFAULT_TRADE_SIZE must be positive');
  }
  if (config.execution.maxTotalExposure <= 0) {
    errors.push('MAX_TOTAL_EXPOSURE must be positive');
  }

  return errors;
}
