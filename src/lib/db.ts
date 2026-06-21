import Database from "better-sqlite3";
import path from "path";

const DB_PATH = path.join(process.cwd(), "news.db");

let db: Database.Database;

export function getDb(): Database.Database {
  if (!db) {
    db = new Database(DB_PATH);
    db.pragma("journal_mode = WAL");
    initSchema(db);
    migrate(db);
  }
  return db;
}

function migrate(db: Database.Database) {
  const cols = db.prepare("PRAGMA table_info(news_items)").all() as Array<{ name: string }>;
  const names = cols.map((c) => c.name);

  if (!names.includes("is_trump")) {
    db.exec("ALTER TABLE news_items ADD COLUMN is_trump INTEGER NOT NULL DEFAULT 0");
    db.exec(`UPDATE news_items SET is_trump = 1 WHERE
      lower(title) LIKE '%trump%' OR lower(title) LIKE '%tariff%' OR
      lower(summary) LIKE '%trump%' OR lower(summary) LIKE '%tariff%'`);
  }
  if (!names.includes("upvotes")) {
    db.exec("ALTER TABLE news_items ADD COLUMN upvotes INTEGER NOT NULL DEFAULT 0");
  }
  if (!names.includes("subreddit")) {
    db.exec("ALTER TABLE news_items ADD COLUMN subreddit TEXT");
  }
}

function initSchema(db: Database.Database) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS news_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      source TEXT NOT NULL,
      title TEXT NOT NULL,
      summary TEXT,
      url TEXT UNIQUE,
      published_at TEXT NOT NULL,
      fetched_at TEXT NOT NULL DEFAULT (datetime('now')),
      analyzed INTEGER NOT NULL DEFAULT 0,
      is_trump INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS analyses (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      news_id INTEGER REFERENCES news_items(id),
      asset TEXT NOT NULL,
      direction TEXT NOT NULL CHECK(direction IN ('bullish', 'bearish', 'neutral')),
      score INTEGER NOT NULL CHECK(score BETWEEN -5 AND 5),
      confidence TEXT NOT NULL CHECK(confidence IN ('high', 'medium', 'low')),
      reasoning TEXT,
      analyzed_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS bias_snapshots (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      asset TEXT NOT NULL,
      score REAL NOT NULL,
      direction TEXT NOT NULL,
      key_drivers TEXT NOT NULL,
      snapshot_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE INDEX IF NOT EXISTS idx_news_analyzed ON news_items(analyzed);
    CREATE INDEX IF NOT EXISTS idx_news_trump ON news_items(is_trump);

    CREATE INDEX IF NOT EXISTS idx_news_published ON news_items(published_at DESC);
    CREATE INDEX IF NOT EXISTS idx_analyses_asset ON analyses(asset);
    CREATE INDEX IF NOT EXISTS idx_bias_asset_time ON bias_snapshots(asset, snapshot_at DESC);
  `);
}
