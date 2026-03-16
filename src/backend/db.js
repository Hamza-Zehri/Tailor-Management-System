const Database = require('better-sqlite3');
const fs = require('fs');

let dbInstance = null;

function initDatabase(dbPath) {
  const firstTime = !fs.existsSync(dbPath);
  dbInstance = new Database(dbPath);

  if (firstTime) {
    dbInstance.pragma('journal_mode = WAL');
  }

  dbInstance.exec(`
    CREATE TABLE IF NOT EXISTS shops (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      name TEXT NOT NULL,
      logo_path TEXT,
      owner_name TEXT,
      phone TEXT,
      address TEXT
    );

    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      username TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL CHECK (role IN ('admin', 'employee')),
      active INTEGER NOT NULL DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS clients (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      client_code TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      phone TEXT,
      address TEXT,
      notes TEXT,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS measurements (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      client_id INTEGER NOT NULL,
      shoulder REAL,
      chest REAL,
      waist REAL,
      arm_length REAL,
      neck REAL,
      shirt_length REAL,
      trouser_length REAL,
      notes TEXT,
      created_at TEXT NOT NULL,
      FOREIGN KEY (client_id) REFERENCES clients(id)
    );

    CREATE TABLE IF NOT EXISTS orders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      client_id INTEGER NOT NULL,
      cloth_type TEXT NOT NULL,
      num_clothes INTEGER NOT NULL,
      price_per_unit REAL NOT NULL,
      total_price REAL NOT NULL,
      advance REAL NOT NULL DEFAULT 0,
      remaining REAL NOT NULL,
      delivered_clothes INTEGER NOT NULL DEFAULT 0,
      delivery_date TEXT,
      status TEXT NOT NULL CHECK (status IN ('pending', 'ready', 'delivered')),
      created_at TEXT NOT NULL,
      FOREIGN KEY (client_id) REFERENCES clients(id)
    );

    CREATE TABLE IF NOT EXISTS payments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_id INTEGER NOT NULL,
      amount REAL NOT NULL,
      paid_at TEXT NOT NULL,
      FOREIGN KEY (order_id) REFERENCES orders(id)
    );

    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value TEXT
    );
  `);
}

function getDb() {
  if (!dbInstance) {
    throw new Error('Database not initialized');
  }
  return dbInstance;
}

module.exports = {
  initDatabase,
  getDb
};

