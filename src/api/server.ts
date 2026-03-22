import express from 'express';
import cors from 'cors';
import { BotConfig } from '../config/config';
import { Logger } from '../utils/logger';
import type { Bot } from '../bot';
import type { Server } from 'http';

export function createApiServer(bot: Bot, config: BotConfig, logger: Logger): Server {
  const app = express();

  app.use(cors({ origin: config.api.corsOrigins }));
  app.use(express.json());

  // Bot status
  app.get('/api/status', (_req, res) => {
    res.json({
      data: {
        mode: bot.getMode(),
        uptime_ms: bot.getUptime(),
        uptime_formatted: formatUptime(bot.getUptime()),
        ws_connected: bot.isWsConnected(),
        orderbook_count: bot.getOrderbookCount(),
        markets_monitored: bot.getMarketCount(),
      },
      timestamp: new Date().toISOString(),
    });
  });

  // Portfolio
  app.get('/api/portfolio', (_req, res) => {
    const state = bot.getPortfolioState();
    res.json({ data: state, timestamp: new Date().toISOString() });
  });

  // Portfolio history (equity curve)
  app.get('/api/portfolio/history', (req, res) => {
    const limit = parseInt(req.query.limit as string, 10) || 500;
    const history = bot.snapshotsRepo.getHistory(limit);
    res.json({ data: history, timestamp: new Date().toISOString() });
  });

  // Positions
  app.get('/api/positions', (_req, res) => {
    const positions = bot.positionsRepo.getAll();
    res.json({ data: positions, timestamp: new Date().toISOString() });
  });

  // Trades
  app.get('/api/trades', (req, res) => {
    const limit = parseInt(req.query.limit as string, 10) || 50;
    const offset = parseInt(req.query.offset as string, 10) || 0;
    const status = req.query.status as string | undefined;
    const trades = bot.tradesRepo.getRecent(limit, offset, status);
    res.json({ data: trades, timestamp: new Date().toISOString() });
  });

  // Trade stats
  app.get('/api/trades/stats', (_req, res) => {
    const stats = bot.tradesRepo.getStats();
    res.json({ data: stats, timestamp: new Date().toISOString() });
  });

  // Opportunities
  app.get('/api/opportunities', (req, res) => {
    const limit = parseInt(req.query.limit as string, 10) || 50;
    const opportunities = bot.opportunitiesRepo.getRecent(limit);
    res.json({ data: opportunities, timestamp: new Date().toISOString() });
  });

  const server = app.listen(config.api.port, () => {
    logger.info(`📡 API server listening on http://localhost:${config.api.port}`);
  });

  return server;
}

function formatUptime(ms: number): string {
  const seconds = Math.floor(ms / 1000);
  const minutes = Math.floor(seconds / 60);
  const hours = Math.floor(minutes / 60);

  if (hours > 0) return `${hours}h ${minutes % 60}m`;
  if (minutes > 0) return `${minutes}m ${seconds % 60}s`;
  return `${seconds}s`;
}
