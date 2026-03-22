import Database from 'better-sqlite3';

export interface TradeLeg {
  asset_id: string;
  side: 'buy' | 'sell';
  price: number;
  size: number;
  order_id?: string;
  fill_price?: number;
  fill_size?: number;
}

export interface TradeRow {
  id: number;
  market_id: string;
  question: string | null;
  mode: 'live' | 'dry-run';
  status: 'pending' | 'partial' | 'filled' | 'failed' | 'cancelled';
  basket_cost: number | null;
  expected_profit: number | null;
  realized_pnl: number | null;
  legs_json: string;
  created_at: string;
  updated_at: string;
  settled_at: string | null;
}

export class TradesRepository {
  private db: Database.Database;

  constructor(db: Database.Database) {
    this.db = db;
  }

  insert(trade: {
    market_id: string;
    question?: string;
    mode: 'live' | 'dry-run';
    legs: TradeLeg[];
    basket_cost?: number;
    expected_profit?: number;
  }): number {
    const stmt = this.db.prepare(`
      INSERT INTO trades (market_id, question, mode, legs_json, basket_cost, expected_profit)
      VALUES (?, ?, ?, ?, ?, ?)
    `);

    const result = stmt.run(
      trade.market_id,
      trade.question || null,
      trade.mode,
      JSON.stringify(trade.legs),
      trade.basket_cost ?? null,
      trade.expected_profit ?? null
    );

    return result.lastInsertRowid as number;
  }

  updateStatus(id: number, status: TradeRow['status']): void {
    this.db.prepare(
      `UPDATE trades SET status = ?, updated_at = datetime('now') WHERE id = ?`
    ).run(status, id);
  }

  settle(id: number, realizedPnl: number): void {
    this.db.prepare(
      `UPDATE trades SET status = 'filled', realized_pnl = ?, settled_at = datetime('now'), updated_at = datetime('now') WHERE id = ?`
    ).run(realizedPnl, id);
  }

  getById(id: number): TradeRow | undefined {
    return this.db.prepare('SELECT * FROM trades WHERE id = ?').get(id) as TradeRow | undefined;
  }

  getRecent(limit: number = 50, offset: number = 0, status?: string): TradeRow[] {
    if (status) {
      return this.db.prepare(
        'SELECT * FROM trades WHERE status = ? ORDER BY created_at DESC LIMIT ? OFFSET ?'
      ).all(status, limit, offset) as TradeRow[];
    }
    return this.db.prepare(
      'SELECT * FROM trades ORDER BY created_at DESC LIMIT ? OFFSET ?'
    ).all(limit, offset) as TradeRow[];
  }

  getStats(): {
    total: number;
    filled: number;
    failed: number;
    win_count: number;
    loss_count: number;
    win_rate: number;
    avg_profit: number;
    total_realized_pnl: number;
    best_trade: number;
    worst_trade: number;
  } {
    const row = this.db.prepare(`
      SELECT
        COUNT(*) as total,
        SUM(CASE WHEN status = 'filled' THEN 1 ELSE 0 END) as filled,
        SUM(CASE WHEN status = 'failed' THEN 1 ELSE 0 END) as failed,
        SUM(CASE WHEN realized_pnl > 0 THEN 1 ELSE 0 END) as win_count,
        SUM(CASE WHEN realized_pnl <= 0 AND realized_pnl IS NOT NULL THEN 1 ELSE 0 END) as loss_count,
        AVG(CASE WHEN realized_pnl IS NOT NULL THEN realized_pnl END) as avg_profit,
        COALESCE(SUM(realized_pnl), 0) as total_realized_pnl,
        COALESCE(MAX(realized_pnl), 0) as best_trade,
        COALESCE(MIN(realized_pnl), 0) as worst_trade
      FROM trades
    `).get() as any;

    const settled = (row.win_count || 0) + (row.loss_count || 0);
    return {
      total: row.total || 0,
      filled: row.filled || 0,
      failed: row.failed || 0,
      win_count: row.win_count || 0,
      loss_count: row.loss_count || 0,
      win_rate: settled > 0 ? (row.win_count || 0) / settled : 0,
      avg_profit: row.avg_profit || 0,
      total_realized_pnl: row.total_realized_pnl || 0,
      best_trade: row.best_trade || 0,
      worst_trade: row.worst_trade || 0,
    };
  }
}
