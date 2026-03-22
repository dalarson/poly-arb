import Database from 'better-sqlite3';

export interface OpportunityRow {
  id: number;
  market_id: string;
  question: string | null;
  basket_price: number;
  profit_margin: number;
  outcomes_json: string;
  detected_at: string;
  acted_on: number;
  trade_id: number | null;
}

export interface SnapshotRow {
  id: number;
  total_balance: number;
  deployed: number;
  available: number;
  unrealized_pnl: number | null;
  realized_pnl: number | null;
  snapshot_at: string;
}

export class OpportunitiesRepository {
  private db: Database.Database;

  constructor(db: Database.Database) {
    this.db = db;
  }

  insert(opp: {
    market_id: string;
    question?: string;
    basket_price: number;
    profit_margin: number;
    outcomes: Array<{ id: string; name: string; price: number }>;
    acted_on?: boolean;
    trade_id?: number;
  }): number {
    const result = this.db.prepare(`
      INSERT INTO opportunities (market_id, question, basket_price, profit_margin, outcomes_json, acted_on, trade_id)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run(
      opp.market_id,
      opp.question || null,
      opp.basket_price,
      opp.profit_margin,
      JSON.stringify(opp.outcomes),
      opp.acted_on ? 1 : 0,
      opp.trade_id || null
    );

    return result.lastInsertRowid as number;
  }

  markActedOn(id: number, tradeId: number): void {
    this.db.prepare(
      'UPDATE opportunities SET acted_on = 1, trade_id = ? WHERE id = ?'
    ).run(tradeId, id);
  }

  getRecent(limit: number = 50): OpportunityRow[] {
    return this.db.prepare(
      'SELECT * FROM opportunities ORDER BY detected_at DESC LIMIT ?'
    ).all(limit) as OpportunityRow[];
  }
}

export class PortfolioSnapshotsRepository {
  private db: Database.Database;

  constructor(db: Database.Database) {
    this.db = db;
  }

  insert(snapshot: {
    total_balance: number;
    deployed: number;
    available: number;
    unrealized_pnl?: number;
    realized_pnl?: number;
  }): void {
    this.db.prepare(`
      INSERT INTO portfolio_snapshots (total_balance, deployed, available, unrealized_pnl, realized_pnl)
      VALUES (?, ?, ?, ?, ?)
    `).run(
      snapshot.total_balance,
      snapshot.deployed,
      snapshot.available,
      snapshot.unrealized_pnl ?? null,
      snapshot.realized_pnl ?? null
    );
  }

  getHistory(limit: number = 500): SnapshotRow[] {
    return this.db.prepare(
      'SELECT * FROM portfolio_snapshots ORDER BY snapshot_at ASC LIMIT ?'
    ).all(limit) as SnapshotRow[];
  }

  getLatest(): SnapshotRow | undefined {
    return this.db.prepare(
      'SELECT * FROM portfolio_snapshots ORDER BY snapshot_at DESC LIMIT 1'
    ).get() as SnapshotRow | undefined;
  }
}

export class BotStateRepository {
  private db: Database.Database;

  constructor(db: Database.Database) {
    this.db = db;
  }

  set(key: string, value: string): void {
    this.db.prepare(`
      INSERT INTO bot_state (key, value, updated_at) VALUES (?, ?, datetime('now'))
      ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = datetime('now')
    `).run(key, value);
  }

  get(key: string): string | undefined {
    const row = this.db.prepare('SELECT value FROM bot_state WHERE key = ?').get(key) as { value: string } | undefined;
    return row?.value;
  }
}
