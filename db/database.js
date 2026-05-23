const Database = require('better-sqlite3');
const path = require('path');
const fs = require('fs');

const DB_DIR = path.join(__dirname, '..', 'data');
const DB_PATH = path.join(DB_DIR, 'cctv.db');

if (!fs.existsSync(DB_DIR)) fs.mkdirSync(DB_DIR, { recursive: true });

const db = new Database(DB_PATH);
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

function initSchema() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL CHECK(role IN ('admin', 'user')),
      created_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS products (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      system_type TEXT NOT NULL,
      brand TEXT,
      sub_category TEXT,
      category_id INTEGER,
      sub_category_id INTEGER,
      price REAL,
      availability TEXT DEFAULT 'YES',
      description TEXT DEFAULT '',
      sort_order INTEGER DEFAULT 0,
      active INTEGER DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS quotations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      quote_id TEXT UNIQUE NOT NULL,
      customer_name TEXT NOT NULL,
      customer_address TEXT,
      customer_phone TEXT,
      quote_date TEXT NOT NULL,
      items_json TEXT NOT NULL,
      subtotal REAL DEFAULT 0,
      discount_value REAL DEFAULT 0,
      discount_type TEXT DEFAULT 'fixed',
      labour_charge REAL DEFAULT 0,
      grand_total REAL DEFAULT 0,
      created_by TEXT,
      created_at TEXT DEFAULT (datetime('now'))
    );
  `);
}

initSchema();

module.exports = db;
