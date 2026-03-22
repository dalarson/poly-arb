import Database from 'better-sqlite3';
import * as path from 'path';
import * as fs from 'fs';
import { Logger } from '../utils/logger';

export class AppDatabase {
  private db: Database.Database;
  private logger: Logger;

  constructor(dbPath: string, logger: Logger) {
    this.logger = logger;

    // Ensure data directory exists
    const dir = path.dirname(dbPath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }

    this.db = new Database(dbPath);
    this.db.pragma('journal_mode = WAL');
    this.db.pragma('foreign_keys = ON');

    this.runMigrations();
    this.logger.info(`Database initialized at ${dbPath}`);
  }

  get connection(): Database.Database {
    return this.db;
  }

  close(): void {
    this.db.close();
  }

  private runMigrations(): void {
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS schema_version (
        version INTEGER PRIMARY KEY,
        applied_at TEXT NOT NULL DEFAULT (datetime('now'))
      );
    `);

    const currentVersion = this.db.prepare(
      'SELECT MAX(version) as version FROM schema_version'
    ).get() as { version: number | null };

    const version = currentVersion?.version ?? 0;

    if (version < 1) this.migrateV1();

    this.logger.debug(`Database schema at version ${Math.max(version, 1)}`);
  }

  private migrateV1(): void {
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS opportunities (
        id            INTEGER PRIMARY KEY AUTOINCREMENT,
        market_id     TEXT NOT NULL,
        question      TEXT,
        basket_price  REAL NOT NULL,
        profit_margin REAL NOT NULL,
        outcomes_json TEXT NOT NULL,
        detected_at   TEXT NOT NULL DEFAULT (datetime('now')),
        acted_on      INTEGER NOT NULL DEFAULT 0,
        trade_id      INTEGER
      );

      CREATE TABLE IF NOT EXISTS trades (
        id              INTEGER PRIMARY KEY AUTOINCREMENT,
        market_id       TEXT NOT NULL,
        question        TEXT,
        mode            TEXT NOT NULL CHECK (mode IN ('live', 'dry-run')),
        status          TEXT NOT NULL DEFAULT 'pending'
                        CHECK (status IN ('pending','partial','filled','failed','cancelled')),
        basket_cost     REAL,
        expected_profit REAL,
        realized_pnl    REAL,
        legs_json       TEXT NOT NULL,
        created_at      TEXT NOT NULL DEFAULT (datetime('now')),
        updated_at      TEXT NOT NULL DEFAULT (datetime('now')),
        settled_at      TEXT
      );

      CREATE TABLE IF NOT EXISTS positions (
        id             INTEGER PRIMARY KEY AUTOINCREMENT,
        asset_id       TEXT NOT NULL UNIQUE,
        market_id      TEXT NOT NULL,
        outcome        TEXT,
        side           TEXT NOT NULL CHECK (side IN ('buy', 'sell')),
        size           REAL NOT NULL DEFAULT 0,
        avg_price      REAL NOT NULL DEFAULT 0,
        cost_basis     REAL NOT NULL DEFAULT 0,
        current_val    REAL,
        unrealized_pnl REAL,
        updated_at     TEXT NOT NULL DEFAULT (datetime('now'))
      );

      CREATE TABLE IF NOT EXISTS portfolio_snapshots (
        id             INTEGER PRIMARY KEY AUTOINCREMENT,
        total_balance  REAL NOT NULL,
        deployed       REAL NOT NULL,
        available      REAL NOT NULL,
        unrealized_pnl REAL,
        realized_pnl   REAL,
        snapshot_at    TEXT NOT NULL DEFAULT (datetime('now'))
      );

      CREATE TABLE IF NOT EXISTS bot_state (
        key        TEXT PRIMARY KEY,
        value      TEXT NOT NULL,
        updated_at TEXT NOT NULL DEFAULT (datetime('now'))
      );

      CREATE INDEX IF NOT EXISTS idx_trades_market ON trades(market_id);
      CREATE INDEX IF NOT EXISTS idx_trades_status ON trades(status);
      CREATE INDEX IF NOT EXISTS idx_positions_market ON positions(market_id);
      CREATE INDEX IF NOT EXISTS idx_opportunities_detected ON opportunities(detected_at);
      CREATE INDEX IF NOT EXISTS idx_portfolio_snapshots_at ON portfolio_snapshots(snapshot_at);

      INSERT INTO schema_version (version) VALUES (1);
    `);

    this.logger.debug('Applied database migration v1');
  }
}
