import bcrypt from 'bcryptjs'
import { getDb } from '../database/index.js'

const publicUser = 'id, username, name, role, status, created_at'

export const authService = {
  login(username: string, password: string) {
    const user = getDb().prepare("SELECT * FROM users WHERE username = ? AND status = 'active'").get(username) as any
    if (!user || !bcrypt.compareSync(password, user.password_hash)) throw new Error('Sai tài khoản hoặc mật khẩu')
    const { password_hash, ...safeUser } = user
    return safeUser
  }
}

const settingKeys = ['store_name', 'store_logo', 'store_cover', 'store_address', 'wifi_name', 'wifi_password', 'setup_completed', 'bank_name', 'bank_account', 'bank_owner', 'momo_phone', 'momo_owner', 'printer_name', 'print_silent']

function readSettings() {
  const rows = getDb().prepare('SELECT key, value FROM settings').all() as Array<{ key: string; value: string }>
  return Object.fromEntries(rows.map(row => [row.key, row.value]))
}

export const settingsService = {
  get() {
    return readSettings()
  },
  update(data: Record<string, string | number>) {
    const db = getDb()
    const tx = db.transaction(() => {
      const updateStatement = db.prepare('UPDATE settings SET value = ? WHERE key = ?')
      const insertStatement = db.prepare('INSERT INTO settings (key, value) VALUES (?, ?)')
      settingKeys.forEach(key => {
        if (data[key] === undefined) return
        const value = String(data[key] ?? '').trim()
        const result = updateStatement.run(value, key)
        if (result.changes === 0) insertStatement.run(key, value)
      })
    })
    tx()
    return readSettings()
  }
}

export const userService = {
  list() {
    return getDb().prepare(`SELECT ${publicUser} FROM users ORDER BY created_at DESC`).all()
  },
  create(data: any) {
    const payload = normalizeUserPayload(data, true)
    const exists = getDb().prepare('SELECT id FROM users WHERE username = ?').get(payload.username)
    if (exists) throw new Error('Tên đăng nhập đã tồn tại')
    const result = getDb().prepare('INSERT INTO users (username,password_hash,name,role,status) VALUES (?,?,?,?,?)')
      .run(payload.username, bcrypt.hashSync(payload.password, 10), payload.name, payload.role, payload.status)
    return getDb().prepare(`SELECT ${publicUser} FROM users WHERE id = ?`).get(result.lastInsertRowid)
  },
  update(id: number, data: any) {
    const payload = normalizeUserPayload(data, false)
    ensureLastActiveAdminSafe(id, payload.role, payload.status)
    const duplicate = getDb().prepare('SELECT id FROM users WHERE username = ? AND id <> ?').get(payload.username, id)
    if (duplicate) throw new Error('Tên đăng nhập đã tồn tại')
    const result = getDb().prepare('UPDATE users SET username = ?, name = ?, role = ?, status = ? WHERE id = ?')
      .run(payload.username, payload.name, payload.role, payload.status, id)
    if (result.changes === 0) throw new Error('Không tìm thấy nhân viên')
    return getDb().prepare(`SELECT ${publicUser} FROM users WHERE id = ?`).get(id)
  },
  remove(id: number) {
    const user = getDb().prepare('SELECT role FROM users WHERE id = ?').get(id) as any
    if (!user) throw new Error('Không tìm thấy nhân viên')
    ensureLastActiveAdminSafe(id, user.role, 'inactive')
    getDb().prepare("UPDATE users SET status = 'inactive' WHERE id = ?").run(id)
    return { ok: true }
  },
  activate(id: number) {
    const result = getDb().prepare("UPDATE users SET status = 'active' WHERE id = ?").run(id)
    if (result.changes === 0) throw new Error('Không tìm thấy nhân viên')
    return { ok: true }
  },
  resetPassword(id: number, password: string) {
    const normalized = normalizePassword(password)
    const result = getDb().prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(bcrypt.hashSync(normalized, 10), id)
    if (result.changes === 0) throw new Error('Không tìm thấy nhân viên')
    return { ok: true }
  }
}
function normalizePassword(password: string) {
  const value = String(password ?? '')
  if (value.length < 6) throw new Error('Mật khẩu phải có ít nhất 6 ký tự')
  return value
}

function normalizeUserPayload(data: any, requirePassword: boolean) {
  const username = String(data.username ?? '').trim()
  const name = String(data.name ?? '').trim()
  if (!username) throw new Error('Vui lòng nhập tên đăng nhập')
  if (!name) throw new Error('Vui lòng nhập tên nhân viên')
  if (requirePassword) normalizePassword(String(data.password ?? ''))
  return {
    username,
    name,
    password: String(data.password ?? ''),
    role: data.role === 'admin' ? 'admin' : 'staff',
    status: data.status === 'inactive' ? 'inactive' : 'active'
  }
}

function ensureLastActiveAdminSafe(id: number, nextRole: string, nextStatus: string) {
  const current = getDb().prepare('SELECT role, status FROM users WHERE id = ?').get(id) as any
  if (!current) throw new Error('Không tìm thấy nhân viên')
  const staysActiveAdmin = nextRole === 'admin' && nextStatus === 'active'
  if (current.role === 'admin' && current.status === 'active' && !staysActiveAdmin) {
    const activeAdminCount = (getDb().prepare("SELECT COUNT(*) count FROM users WHERE role = 'admin' AND status = 'active' AND id <> ?").get(id) as any).count
    if (activeAdminCount === 0) throw new Error('Không thể khóa hoặc hạ quyền admin cuối cùng')
  }
}

export const categoryService = {
  list(filters: any = {}) {
    const where = filters.includeInactive ? '' : "WHERE status = 'active'"
    return getDb().prepare(`SELECT * FROM categories ${where} ORDER BY name`).all()
  },
  create(data: any) {
    const payload = normalizeCategoryPayload(data)
    const existing = getDb().prepare('SELECT * FROM categories WHERE lower(name) = lower(?)').get(payload.name) as any
    if (existing) {
      if (existing.status === 'inactive') {
        getDb().prepare('UPDATE categories SET description = ?, status = ? WHERE id = ?').run(payload.description, payload.status, existing.id)
        return getDb().prepare('SELECT * FROM categories WHERE id = ?').get(existing.id)
      }
      throw new Error('Tên danh mục đã tồn tại')
    }
    const result = getDb().prepare('INSERT INTO categories (name, description, status) VALUES (?, ?, ?)').run(payload.name, payload.description, payload.status)
    return getDb().prepare('SELECT * FROM categories WHERE id = ?').get(result.lastInsertRowid)
  },
  update(id: number, data: any) {
    const payload = normalizeCategoryPayload(data)
    const duplicate = getDb().prepare('SELECT id FROM categories WHERE lower(name) = lower(?) AND id <> ?').get(payload.name, id) as any
    if (duplicate) throw new Error('Tên danh mục đã tồn tại')
    getDb().prepare('UPDATE categories SET name = ?, description = ?, status = ? WHERE id = ?').run(payload.name, payload.description, payload.status, id)
    return getDb().prepare('SELECT * FROM categories WHERE id = ?').get(id)
  },
  remove(id: number) {
    const result = getDb().prepare("UPDATE categories SET status = 'inactive' WHERE id = ?").run(id)
    if (result.changes === 0) throw new Error('Không tìm thấy danh mục để ngừng bán')
    return { ok: true }
  },
  activate(id: number) {
    const result = getDb().prepare("UPDATE categories SET status = 'active' WHERE id = ?").run(id)
    if (result.changes === 0) throw new Error('Không tìm thấy danh mục để mở bán')
    return { ok: true }
  }
}

function normalizeCategoryPayload(data: any) {
  const name = String(data.name ?? '').trim()
  if (!name) throw new Error('Vui lòng nhập tên danh mục')
  return {
    name,
    description: String(data.description ?? '').trim(),
    status: data.status === 'inactive' ? 'inactive' : 'active'
  }
}

function getProductById(id: number) {
  return getDb().prepare(
    'SELECT p.*, c.name as category_name FROM products p JOIN categories c ON c.id = p.category_id WHERE p.id = ?'
  ).get(id)
}

function normalizeProductPayload(data: any) {
  const categoryId = Number(data.category_id)
  const price = Number(data.price)
  if (!categoryId) throw new Error('Vui lòng chọn danh mục')
  if (!data.name?.trim()) throw new Error('Vui lòng nhập tên món')
  if (!Number.isFinite(price) || price < 0) throw new Error('Giá món không hợp lệ')
  return {
    category_id: categoryId,
    name: data.name.trim(),
    price,
    image: data.image ?? '',
    description: data.description ?? '',
    status: data.status === 'inactive' ? 'inactive' : 'active'
  }
}

export const productService = {
  list(filters: any = {}) {
    const where: string[] = []
    const params: any[] = []
    if (!filters.includeInactive) { where.push("p.status = 'active'"); where.push("c.status = 'active'") }
    if (filters.search) { where.push('p.name LIKE ?'); params.push(`%${filters.search}%`) }
    if (filters.categoryId) { where.push('p.category_id = ?'); params.push(filters.categoryId) }
    return getDb().prepare(`
      SELECT p.*, c.name as category_name FROM products p
      JOIN categories c ON c.id = p.category_id
      ${where.length ? `WHERE ${where.join(' AND ')}` : ''}
      ORDER BY p.created_at DESC
    `).all(...params)
  },
  create(data: any) {
    const payload = normalizeProductPayload(data)
    const result = getDb().prepare('INSERT INTO products (category_id,name,price,image,description,status) VALUES (?,?,?,?,?,?)')
      .run(payload.category_id, payload.name, payload.price, payload.image, payload.description, payload.status)
    return getProductById(Number(result.lastInsertRowid))
  },
  update(id: number, data: any) {
    const payload = normalizeProductPayload(data)
    const result = getDb().prepare('UPDATE products SET category_id=?, name=?, price=?, image=?, description=?, status=? WHERE id=?')
      .run(payload.category_id, payload.name, payload.price, payload.image, payload.description, payload.status, id)
    if (result.changes === 0) throw new Error('Không tìm thấy món để cập nhật')
    return getProductById(id)
  },
  remove(id: number) {
    const result = getDb().prepare("UPDATE products SET status = 'inactive' WHERE id = ?").run(id)
    if (result.changes === 0) throw new Error('Không tìm thấy món để ngừng bán')
    return { ok: true }
  },
  activate(id: number) {
    const result = getDb().prepare("UPDATE products SET status = 'active' WHERE id = ?").run(id)
    if (result.changes === 0) throw new Error('Không tìm thấy món để mở bán')
    return { ok: true }
  }
}

export const orderService = {
  create(payload: { userId: number; items: Array<{ productId: number; quantity: number; note?: string }>; discountPercent?: number; paymentMethod?: string; vatPercent?: number }) {
    if (!payload.items.length) throw new Error('Giỏ hàng trống')
    const db = getDb()
    const tx = db.transaction(() => {
      const products = payload.items.map(item => {
        const product = db.prepare("SELECT * FROM products WHERE id = ? AND status = 'active'").get(item.productId) as any
        if (!product) throw new Error('Món không còn bán')
        return { ...product, quantity: item.quantity, note: String(item.note ?? '').trim(), subtotal: product.price * item.quantity }
      })
      const subtotal = products.reduce((sum, item) => sum + item.subtotal, 0)
      const discountPercent = Math.max(0, Math.min(100, Number(payload.discountPercent ?? 0)))
      const discountAmount = Math.round(subtotal * discountPercent / 100)
      const afterDiscount = Math.max(0, subtotal - discountAmount)
      const vatPercent = Math.max(0, Math.min(100, Number(payload.vatPercent ?? 0)))
      const vatAmount = Math.round(afterDiscount * vatPercent / 100)
      const total = afterDiscount + vatAmount
      const paymentMethod = normalizePaymentMethod(payload.paymentMethod)
      const code = createOrderCode()
      const orderResult = db.prepare('INSERT INTO orders (code,user_id,subtotal,discount_percent,discount_amount,vat_percent,vat_amount,total,payment_method) VALUES (?,?,?,?,?,?,?,?,?)')
        .run(code, payload.userId, subtotal, discountPercent, discountAmount, vatPercent, vatAmount, total, paymentMethod)
      const insertItem = db.prepare('INSERT INTO order_items (order_id,product_id,product_name,price,quantity,note,subtotal) VALUES (?,?,?,?,?,?,?)')
      products.forEach(item => insertItem.run(orderResult.lastInsertRowid, item.id, item.name, item.price, item.quantity, item.note, item.subtotal))
      return db.prepare('SELECT * FROM orders WHERE id = ?').get(orderResult.lastInsertRowid)
    })
    return tx()
  },
  list(filters: { role: string; userId: number; date?: string }) {
    const params: any[] = []
    const where: string[] = []
    if (filters.date) { where.push('date(o.created_at) = date(?)'); params.push(filters.date) }
    return getDb().prepare(`SELECT o.*, u.name as user_name FROM orders o JOIN users u ON u.id=o.user_id ${where.length ? `WHERE ${where.join(' AND ')}` : ''} ORDER BY o.created_at DESC`).all(...params)
  },
  detail(id: number, context: { role: string; userId: number }) {
    const order = getDb().prepare('SELECT o.*, u.name as user_name FROM orders o JOIN users u ON u.id=o.user_id WHERE o.id=?').get(id) as any
    if (!order) throw new Error('Không tìm thấy hóa đơn')
    const items = getDb().prepare('SELECT * FROM order_items WHERE order_id=?').all(id)
    return { order, items }
  }
}

function createOrderCode() {
  const row = getDb().prepare("SELECT COALESCE(MAX(CAST(code AS INTEGER)), 0) value FROM orders WHERE code NOT GLOB '*[^0-9]*' AND length(code) BETWEEN 1 AND 7").get() as { value: number }
  return String((row.value || 0) + 1).padStart(6, '0')
}

function normalizePaymentMethod(method?: string) {
  const allowed = ['cash', 'bank_transfer', 'card', 'e_wallet', 'other']
  return allowed.includes(method ?? '') ? method : 'cash'
}

export const reportService = {
  summary(filters: { dateFrom?: string; dateTo?: string } = {}) {
    const db = getDb()
    const where: string[] = []
    const params: any[] = []
    if (filters.dateFrom) { where.push('date(o.created_at) >= date(?)'); params.push(filters.dateFrom) }
    if (filters.dateTo) { where.push('date(o.created_at) <= date(?)'); params.push(filters.dateTo) }
    const clause = where.length ? `WHERE ${where.join(' AND ')}` : ''
    return {
      overview: db.prepare(`SELECT COALESCE(SUM(o.subtotal),0) subtotal, COALESCE(SUM(o.discount_amount),0) discount, COALESCE(SUM(o.total),0) revenue, COUNT(*) orders FROM orders o ${clause}`).get(...params),
      revenueByDay: db.prepare(`SELECT date(o.created_at) day, SUM(o.total) revenue, COUNT(*) orders FROM orders o ${clause} GROUP BY date(o.created_at) ORDER BY day DESC LIMIT 31`).all(...params),
      paymentMethods: db.prepare(`SELECT o.payment_method method, SUM(o.total) revenue, COUNT(*) orders FROM orders o ${clause} GROUP BY o.payment_method ORDER BY revenue DESC`).all(...params),
      soldProducts: db.prepare(`SELECT oi.product_name, SUM(oi.quantity) quantity, SUM(oi.subtotal) gross_revenue FROM order_items oi JOIN orders o ON o.id = oi.order_id ${clause} GROUP BY oi.product_id, oi.product_name ORDER BY quantity DESC`).all(...params)
    }
  }
}

export const dashboardService = {
  summary() {
    const db = getDb()
    return {
      todayRevenue: (db.prepare("SELECT COALESCE(SUM(total),0) total FROM orders WHERE date(created_at)=date('now','localtime')").get() as any).total,
      todayOrders: (db.prepare("SELECT COUNT(*) count FROM orders WHERE date(created_at)=date('now','localtime')").get() as any).count,
      topProducts: db.prepare('SELECT product_name, SUM(quantity) quantity, SUM(subtotal) revenue FROM order_items GROUP BY product_id, product_name ORDER BY quantity DESC LIMIT 5').all(),
      revenueByDay: db.prepare("SELECT date(created_at) day, SUM(total) revenue FROM orders GROUP BY date(created_at) ORDER BY day DESC LIMIT 7").all()
    }
  }
}

