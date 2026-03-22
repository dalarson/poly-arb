import Database from 'better-sqlite3';

export interface PositionRow {
  id: number;
  asset_id: string;
  market_id: string;
  outcome: string | null;
  side: 'buy' | 'sell';
  size: number;
  avg_price: number;
  cost_basis: number;
  current_val: number | null;
  unrealized_pnl: number | null;
  updated_at: string;
}

export class PositionsRepository {
  private db: Database.Database;

  constructor(db: Database.Database) {
    this.db = db;
  }

  upsert(position: {
    asset_id: string;
    market_id: string;
    outcome?: string;
    side: 'buy' | 'sell';
    size: number;
    avg_price: number;
    cost_basis: number;
  }): void {
    this.db.prepare(`
      INSERT INTO positions (asset_id, market_id, outcome, side, size, avg_price, cost_basis)
      VALUES (?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(asset_id) DO UPDATE SET
        size = excluded.size,
        avg_price = excluded.avg_price,
        cost_basis = excluded.cost_basis,
        updated_at = datetime('now')
    `).run(
      position.asset_id,
      position.market_id,
      position.outcome || null,
      position.side,
      position.size,
      position.avg_price,
      position.cost_basis
    );
  }

  updateCurrentValue(assetId: string, currentVal: number, unrealizedPnl: number): void {
    this.db.prepare(
      `UPDATE positions SET current_val = ?, unrealized_pnl = ?, updated_at = datetime('now') WHERE asset_id = ?`
    ).run(currentVal, unrealizedPnl, assetId);
  }

  getByAssetId(assetId: string): PositionRow | undefined {
    return this.db.prepare('SELECT * FROM positions WHERE asset_id = ?').get(assetId) as PositionRow | undefined;
  }

  getByMarketId(marketId: string): PositionRow[] {
    return this.db.prepare('SELECT * FROM positions WHERE market_id = ?').all(marketId) as PositionRow[];
  }

  getAll(): PositionRow[] {
    return this.db.prepare('SELECT * FROM positions WHERE size > 0 ORDER BY updated_at DESC').all() as PositionRow[];
  }

  getTotalDeployed(): number {
    const row = this.db.prepare(
      'SELECT COALESCE(SUM(cost_basis), 0) as total FROM positions WHERE size > 0'
    ).get() as { total: number };
    return row.total;
  }

  getTotalUnrealizedPnl(): number {
    const row = this.db.prepare(
      'SELECT COALESCE(SUM(unrealized_pnl), 0) as total FROM positions WHERE size > 0'
    ).get() as { total: number };
    return row.total;
  }

  remove(assetId: string): void {
    this.db.prepare('UPDATE positions SET size = 0, updated_at = datetime(\'now\') WHERE asset_id = ?').run(assetId);
  }
}
