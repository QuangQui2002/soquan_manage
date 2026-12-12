import Database from 'better-sqlite3'
import bcrypt from 'bcryptjs'
import { app } from 'electron'
import { createHash } from 'node:crypto'
import { extname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { copyFileSync, existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs'

export const DEFAULT_PASSWORD = 'admin123'
export const imageExtensions = ['.jpg', '.jpeg', '.png', '.webp', '.gif']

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
  // better-sqlite3 mặc định dùng NORMAL, cúp điện có thể mất vài đơn cuối. FULL ghi xuống đĩa ngay sau mỗi lần lưu.
  db.pragma('synchronous = FULL')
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
    CREATE TABLE IF NOT EXISTS promotions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL UNIQUE,
      percent REAL NOT NULL CHECK(percent > 0 AND percent <= 100),
      status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active','inactive')),
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );
    CREATE TABLE IF NOT EXISTS orders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      code TEXT NOT NULL UNIQUE,
      user_id INTEGER NOT NULL REFERENCES users(id),
      subtotal INTEGER NOT NULL DEFAULT 0,
      promotion_name TEXT NOT NULL DEFAULT '',
      discount_percent REAL NOT NULL DEFAULT 0,
      discount_amount INTEGER NOT NULL DEFAULT 0,
      vat_percent REAL NOT NULL DEFAULT 0,
      vat_amount INTEGER NOT NULL DEFAULT 0,
      total INTEGER NOT NULL,
      payment_method TEXT NOT NULL DEFAULT 'cash',
      payment_code TEXT NOT NULL DEFAULT '',
      cash_received INTEGER NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'paid' CHECK(status IN ('paid','cancelled')),
      cancel_reason TEXT NOT NULL DEFAULT '',
      cancelled_at TEXT,
      cancelled_by INTEGER REFERENCES users(id),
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
    CREATE TABLE IF NOT EXISTS open_orders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      data TEXT NOT NULL DEFAULT '{}',
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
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
  db.exec(`
    CREATE INDEX IF NOT EXISTS idx_orders_created_at ON orders(created_at);
    CREATE INDEX IF NOT EXISTS idx_order_items_order_id ON order_items(order_id);
  `)
}

function closeDatabase() {
  if (db) {
    db.close()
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
  addColumn('promotion_name', "ALTER TABLE orders ADD COLUMN promotion_name TEXT NOT NULL DEFAULT ''")
  addColumn('discount_percent', 'ALTER TABLE orders ADD COLUMN discount_percent REAL NOT NULL DEFAULT 0')
  addColumn('discount_amount', 'ALTER TABLE orders ADD COLUMN discount_amount INTEGER NOT NULL DEFAULT 0')
  addColumn('vat_percent', 'ALTER TABLE orders ADD COLUMN vat_percent REAL NOT NULL DEFAULT 0')
  addColumn('vat_amount', 'ALTER TABLE orders ADD COLUMN vat_amount INTEGER NOT NULL DEFAULT 0')
  addColumn('payment_code', "ALTER TABLE orders ADD COLUMN payment_code TEXT NOT NULL DEFAULT ''")
  addColumn('cash_received', 'ALTER TABLE orders ADD COLUMN cash_received INTEGER NOT NULL DEFAULT 0')
  addColumn('status', "ALTER TABLE orders ADD COLUMN status TEXT NOT NULL DEFAULT 'paid' CHECK(status IN ('paid','cancelled'))")
  addColumn('cancel_reason', "ALTER TABLE orders ADD COLUMN cancel_reason TEXT NOT NULL DEFAULT ''")
  addColumn('cancelled_at', 'ALTER TABLE orders ADD COLUMN cancelled_at TEXT')
  addColumn('cancelled_by', 'ALTER TABLE orders ADD COLUMN cancelled_by INTEGER REFERENCES users(id)')
  db.exec('UPDATE orders SET subtotal = total WHERE subtotal = 0')
}

function seed() {
  const userCount = db.prepare('SELECT COUNT(*) as count FROM users').get() as { count: number }
  if (userCount.count === 0) {
    db.prepare('INSERT INTO users (username,password_hash,name,role) VALUES (?,?,?,?)')
      .run('admin', bcrypt.hashSync(DEFAULT_PASSWORD, 10), 'Admin', 'admin')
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
    bank_bin: '',
    bank_name: '',
    bank_account: '',
    bank_owner: '',
    momo_phone: '',
    momo_owner: '',
    printer_name: '',
    print_silent: 'false',
    theme_color: ''
  }
  const insert = db.prepare('INSERT OR IGNORE INTO settings (key, value) VALUES (?, ?)')
  Object.entries(defaults).forEach(([key, value]) => insert.run(key, value))
}

function removeDatabaseFiles(path: string) {
  for (const suffix of ['', '-wal', '-shm', '-journal']) rmSync(path + suffix, { force: true })
}

// Ảnh nằm ngoài SQLite nên được nhúng vào file backup, để khôi phục được cả trên máy khác.
function embedImages(backup: Database.Database) {
  const rows = backup.prepare(`
    SELECT image url FROM products WHERE image LIKE 'file:%'
    UNION SELECT value url FROM settings WHERE key IN ('store_logo','store_cover') AND value LIKE 'file:%'
  `).all() as Array<{ url: string }>
  backup.exec('DROP TABLE IF EXISTS backup_images; CREATE TABLE backup_images (url TEXT PRIMARY KEY, ext TEXT NOT NULL, data BLOB NOT NULL)')
  const insert = backup.prepare('INSERT INTO backup_images (url, ext, data) VALUES (?, ?, ?)')
  for (const { url } of rows) {
    try {
      const path = fileURLToPath(url)
      const ext = extname(path).toLowerCase()
      if (imageExtensions.includes(ext)) insert.run(url, ext, readFileSync(path))
    } catch {
      // File ảnh gốc đã mất từ trước thì bỏ qua, không chặn việc backup dữ liệu.
    }
  }
}

function extractImages(backup: Database.Database) {
  if (!hasTable(backup, 'backup_images')) return
  const imagesDir = join(app.getPath('userData'), 'images')
  mkdirSync(imagesDir, { recursive: true })
  for (const { url } of backup.prepare('SELECT url FROM backup_images').all() as Array<{ url: string }>) {
    const { ext, data } = backup.prepare('SELECT ext, data FROM backup_images WHERE url = ?').get(url) as { ext: string; data: Buffer }
    if (!imageExtensions.includes(ext)) continue
    const target = join(imagesDir, `${createHash('sha256').update(data).digest('hex').slice(0, 32)}${ext}`)
    writeFileSync(target, data)
    const localUrl = pathToFileURL(target).toString()
    backup.prepare('UPDATE products SET image = ? WHERE image = ?').run(localUrl, url)
    if (hasTable(backup, 'settings')) backup.prepare("UPDATE settings SET value = ? WHERE key IN ('store_logo','store_cover') AND value = ?").run(localUrl, url)
  }
  backup.exec('DROP TABLE backup_images')
  backup.exec('VACUUM')
}

function hasTable(database: Database.Database, name: string) {
  return Boolean(database.prepare("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = ?").get(name))
}

export async function backupDatabase(filePath: string) {
  if (resolve(filePath).toLowerCase() === resolve(currentDbPath).toLowerCase()) throw new Error('Hãy chọn nơi lưu khác với file dữ liệu đang dùng')
  // Ghi ra file tạm rồi mới đổi tên, để lỗi giữa chừng không làm hỏng bản backup cũ cùng tên.
  const tempPath = `${filePath}.tmp`
  removeDatabaseFiles(tempPath)
  try {
    await getDb().backup(tempPath)
    const backup = new Database(tempPath)
    try {
      backup.pragma('journal_mode = DELETE')
      embedImages(backup)
    } finally {
      backup.close()
    }
    renameSync(tempPath, filePath)
  } catch (error) {
    removeDatabaseFiles(tempPath)
    throw error
  }
}

function prepareRestore(stagingPath: string) {
  let backup: Database.Database | undefined
  try {
    backup = new Database(stagingPath)
    const isSoQuanBackup = backup.pragma('quick_check', { simple: true }) === 'ok'
      && ['users', 'categories', 'products', 'orders', 'order_items'].every(table => hasTable(backup!, table))
    if (!isSoQuanBackup) throw new Error('invalid backup')
  } catch {
    backup?.close()
    throw new Error('File này không phải bản backup hợp lệ của Sổ Quán. Dữ liệu hiện tại vẫn được giữ nguyên.')
  }
  try {
    extractImages(backup)
  } finally {
    backup.close()
  }
}

/** Thay dữ liệu hiện tại bằng bản backup, trả về đường dẫn bản lưu của dữ liệu cũ. */
export async function restoreDatabase(sourcePath: string) {
  const target = currentDbPath
  const stagingPath = `${target}.restore`
  const stamp = new Date().toLocaleString('sv-SE').replace(/\D/g, '')
  const previousPath = target.replace(/\.sqlite$/, `.truoc-restore-${stamp}.sqlite`)
  removeDatabaseFiles(stagingPath)
  try {
    copyFileSync(sourcePath, stagingPath)
    if (existsSync(`${sourcePath}-wal`)) copyFileSync(`${sourcePath}-wal`, `${stagingPath}-wal`)
    prepareRestore(stagingPath)
    await getDb().backup(previousPath)
    closeDatabase()
    try {
      removeDatabaseFiles(target)
      renameSync(stagingPath, target)
      initDatabase()
    } catch (error) {
      closeDatabase()
      removeDatabaseFiles(target)
      copyFileSync(previousPath, target)
      initDatabase()
      throw error
    }
    return previousPath
  } finally {
    removeDatabaseFiles(stagingPath)
  }
}
