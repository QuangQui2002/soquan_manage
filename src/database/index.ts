import Database from 'better-sqlite3'
import bcrypt from 'bcryptjs'
import { app } from 'electron'
import { join } from 'node:path'
import { copyFileSync, existsSync, mkdirSync } from 'node:fs'

let db: Database.Database
let currentDbPath = ''

export function getDb() {
  if (!db) initDatabase()
  return db
}

export function initDatabase() {
  const dataDir = join(app.getPath('userData'), 'data')
  mkdirSync(dataDir, { recursive: true })
  const dbPath = join(dataDir, 'so-quan.sqlite')
  currentDbPath = dbPath
  const legacyDbPath = join(dataDir, 'beanlogix.sqlite')
  if (!existsSync(dbPath) && existsSync(legacyDbPath)) copyFileSync(legacyDbPath, dbPath)
  db = new Database(dbPath)
  db.pragma('journal_mode = WAL')
  db.pragma('foreign_keys = ON')
  migrate()
  seed()
  seedSettings()
  db.prepare("UPDATE users SET name = 'Admin' WHERE username = 'admin' AND name LIKE 'Admin %'").run()
  return db
}

function migrate() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      name TEXT NOT NULL,
      role TEXT NOT NULL CHECK(role IN ('admin','staff')),
      status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active','inactive')),
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );
    CREATE TABLE IF NOT EXISTS categories (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL UNIQUE,
      description TEXT DEFAULT '',
      status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active','inactive')),
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );
    CREATE TABLE IF NOT EXISTS products (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      category_id INTEGER NOT NULL REFERENCES categories(id) ON DELETE RESTRICT,
      name TEXT NOT NULL,
      price INTEGER NOT NULL CHECK(price >= 0),
      image TEXT DEFAULT '',
      description TEXT DEFAULT '',
      status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active','inactive')),
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );
    CREATE TABLE IF NOT EXISTS orders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      code TEXT NOT NULL UNIQUE,
      user_id INTEGER NOT NULL REFERENCES users(id),
      subtotal INTEGER NOT NULL DEFAULT 0,
      discount_percent REAL NOT NULL DEFAULT 0,
      discount_amount INTEGER NOT NULL DEFAULT 0,
      vat_percent REAL NOT NULL DEFAULT 0,
      vat_amount INTEGER NOT NULL DEFAULT 0,
      total INTEGER NOT NULL,
      payment_method TEXT NOT NULL DEFAULT 'cash',
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );
    CREATE TABLE IF NOT EXISTS order_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
      product_id INTEGER NOT NULL REFERENCES products(id),
      product_name TEXT NOT NULL,
      price INTEGER NOT NULL,
      quantity INTEGER NOT NULL,
      note TEXT DEFAULT '',
      subtotal INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );
  `)
  ensureUserColumns()
  ensureOrderColumns()
  ensureOrderItemColumns()
  ensureCategoryColumns()
}

export function getDatabasePath() {
  if (!currentDbPath) initDatabase()
  return currentDbPath
}

export function closeDatabase() {
  if (db) {
    (db as any).close()
    db = undefined as unknown as Database.Database
  }
}

function ensureUserColumns() {
  const columns = (db.prepare('PRAGMA table_info(users)').all() as any[]).map(column => column.name)
  if (!columns.includes('status')) db.exec("ALTER TABLE users ADD COLUMN status TEXT NOT NULL DEFAULT 'active'")
}

function ensureOrderItemColumns() {
  const columns = (db.prepare('PRAGMA table_info(order_items)').all() as any[]).map(column => column.name)
  if (!columns.includes('note')) db.exec("ALTER TABLE order_items ADD COLUMN note TEXT DEFAULT ''")
}

function ensureCategoryColumns() {
  const columns = (db.prepare('PRAGMA table_info(categories)').all() as any[]).map(column => column.name)
  if (!columns.includes('status')) db.exec("ALTER TABLE categories ADD COLUMN status TEXT NOT NULL DEFAULT 'active'")
}

function ensureOrderColumns() {
  const columns = (db.prepare('PRAGMA table_info(orders)').all() as any[]).map(column => column.name)
  const addColumn = (name: string, sql: string) => {
    if (!columns.includes(name)) db.exec(sql)
  }
  addColumn('subtotal', 'ALTER TABLE orders ADD COLUMN subtotal INTEGER NOT NULL DEFAULT 0')
  addColumn('discount_percent', 'ALTER TABLE orders ADD COLUMN discount_percent REAL NOT NULL DEFAULT 0')
  addColumn('discount_amount', 'ALTER TABLE orders ADD COLUMN discount_amount INTEGER NOT NULL DEFAULT 0')
  addColumn('vat_percent', 'ALTER TABLE orders ADD COLUMN vat_percent REAL NOT NULL DEFAULT 0')
  addColumn('vat_amount', 'ALTER TABLE orders ADD COLUMN vat_amount INTEGER NOT NULL DEFAULT 0')
  db.exec('UPDATE orders SET subtotal = total WHERE subtotal = 0')
}

function seed() {
  const userCount = db.prepare('SELECT COUNT(*) as count FROM users').get() as { count: number }
  if (userCount.count === 0) {
    db.prepare('INSERT INTO users (username,password_hash,name,role) VALUES (?,?,?,?)')
      .run('admin', bcrypt.hashSync('admin123', 10), 'Admin', 'admin')
  }
}

function seedSettings() {
  const defaults = {
    store_name: '',
    store_logo: '',
    store_cover: '',
    store_address: '',
    wifi_name: '',
    wifi_password: '',
    setup_completed: 'false',
    bank_name: '',
    bank_account: '',
    bank_owner: '',
    momo_phone: '',
    momo_owner: '',
    printer_name: '',
    print_silent: 'false'
  }
  const insert = db.prepare('INSERT OR IGNORE INTO settings (key, value) VALUES (?, ?)')
  Object.entries(defaults).forEach(([key, value]) => insert.run(key, value))
}

