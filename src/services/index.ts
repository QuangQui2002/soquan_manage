import bcrypt from 'bcryptjs'
import { DEFAULT_PASSWORD, getDb } from '../database/index.js'
import { addDays, periodsBetween, previousRange, toDay, unitFor } from '../shared/dateRange.js'

const publicUser = 'id, username, name, role, status, created_at'

export const authService = {
  login(username: string, password: string) {
    const user = getDb().prepare("SELECT * FROM users WHERE username = ? AND status = 'active'").get(username) as any
    if (!user || !bcrypt.compareSync(password, user.password_hash)) throw new Error('Sai tài khoản hoặc mật khẩu')
    const { password_hash, ...safeUser } = user
    return { ...safeUser, must_change_password: password === DEFAULT_PASSWORD }
  },
  findActive(id: number) {
    return getDb().prepare(`SELECT ${publicUser} FROM users WHERE id = ? AND status = 'active'`).get(id) as any
  },
  replaceDefaultPassword(id: number, password: string) {
    if (password === DEFAULT_PASSWORD) throw new Error('Vui lòng chọn mật khẩu khác mật khẩu mặc định')
    return userService.resetPassword(id, password)
  }
}

const settingKeys = ['store_name', 'store_logo', 'store_cover', 'store_address', 'wifi_name', 'wifi_password', 'setup_completed', 'bank_bin', 'bank_name', 'bank_account', 'bank_owner', 'momo_phone', 'momo_owner', 'printer_name', 'print_silent', 'theme_color']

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
        if (key === 'theme_color' && value && !/^#[0-9a-fA-F]{6}$/.test(value)) throw new Error('Màu chủ đạo không hợp lệ')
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

export const promotionService = {
  list(filters: { includeInactive?: boolean } = {}) {
    const where = filters.includeInactive ? '' : "WHERE status = 'active'"
    return getDb().prepare(`SELECT * FROM promotions ${where} ORDER BY status, name`).all()
  },
  create(data: any) {
    const payload = normalizePromotionPayload(data)
    const result = getDb().prepare('INSERT INTO promotions (name, percent, status) VALUES (?, ?, ?)').run(payload.name, payload.percent, payload.status)
    return getDb().prepare('SELECT * FROM promotions WHERE id = ?').get(result.lastInsertRowid)
  },
  update(id: number, data: any) {
    const payload = normalizePromotionPayload(data, id)
    const result = getDb().prepare('UPDATE promotions SET name = ?, percent = ?, status = ? WHERE id = ?').run(payload.name, payload.percent, payload.status, id)
    if (result.changes === 0) throw new Error('Không tìm thấy khuyến mãi để cập nhật')
    return getDb().prepare('SELECT * FROM promotions WHERE id = ?').get(id)
  },
  remove(id: number) {
    const result = getDb().prepare("UPDATE promotions SET status = 'inactive' WHERE id = ?").run(id)
    if (result.changes === 0) throw new Error('Không tìm thấy khuyến mãi để ngừng')
    return { ok: true }
  },
  activate(id: number) {
    const result = getDb().prepare("UPDATE promotions SET status = 'active' WHERE id = ?").run(id)
    if (result.changes === 0) throw new Error('Không tìm thấy khuyến mãi để mở lại')
    return { ok: true }
  }
}

function normalizePromotionPayload(data: any, id = 0) {
  const name = String(data.name ?? '').trim()
  const percent = Number(data.percent)
  if (!name) throw new Error('Vui lòng nhập tên khuyến mãi')
  if (!(percent > 0 && percent <= 100)) throw new Error('Phần trăm giảm phải lớn hơn 0 và không quá 100')
  const duplicate = getDb().prepare('SELECT id FROM promotions WHERE lower(name) = lower(?) AND id <> ?').get(name, id)
  if (duplicate) throw new Error('Tên khuyến mãi đã tồn tại')
  return { name, percent, status: data.status === 'inactive' ? 'inactive' : 'active' }
}

// Phần trăm giảm luôn lấy từ khuyến mãi admin đã tạo, không nhận con số do màn bán hàng gửi lên.
function getAppliedPromotion(id?: number) {
  if (!id) return { name: '', percent: 0 }
  const promotion = getDb().prepare('SELECT name, percent, status FROM promotions WHERE id = ?').get(id) as { name: string; percent: number; status: string } | undefined
  if (promotion?.status !== 'active') throw new Error(`Khuyến mãi ${promotion ? `"${promotion.name}" ` : ''}đã ngừng áp dụng, vui lòng chọn lại`)
  return promotion
}

const ORDERS_PER_PAGE = 50

// created_at lưu theo UTC. Đổi mốc ngày địa phương sang UTC thay vì đổi cột, để truy vấn vẫn dùng được index.
function localDateRange(dateFrom?: string, dateTo?: string) {
  const where: string[] = []
  const params: string[] = []
  if (dateFrom) { where.push("o.created_at >= datetime(?, 'utc')"); params.push(dateFrom) }
  if (dateTo) { where.push("o.created_at < datetime(?, '+1 day', 'utc')"); params.push(dateTo) }
  return { clause: where.length ? `WHERE ${where.join(' AND ')}` : '', params }
}

export const openOrderService = {
  list() {
    return getDb().prepare('SELECT * FROM open_orders ORDER BY id').all().map(toOpenOrder)
  },
  create() {
    const names = new Set((getDb().prepare('SELECT name FROM open_orders').all() as Array<{ name: string }>).map(row => row.name))
    let number = 1
    while (names.has(`Đơn ${number}`)) number++
    const result = getDb().prepare('INSERT INTO open_orders (name) VALUES (?)').run(`Đơn ${number}`)
    return toOpenOrder(getDb().prepare('SELECT * FROM open_orders WHERE id = ?').get(result.lastInsertRowid))
  },
  // Chỉ cập nhật đơn còn mở: lần lưu đến muộn không được làm sống lại đơn đã thanh toán hoặc đã xóa.
  save(order: any) {
    const data = {
      items: (order.items ?? []).map((item: any) => ({ productId: Number(item.productId), quantity: Number(item.quantity), note: String(item.note ?? '') })),
      promotionId: Number(order.promotionId) || 0,
      vatPercent: Number(order.vatPercent) || 0,
      paymentMethod: normalizePaymentMethod(order.paymentMethod),
      paymentCode: String(order.paymentCode ?? ''),
      cashReceived: Number(order.cashReceived) || 0
    }
    getDb().prepare('UPDATE open_orders SET name = ?, data = ? WHERE id = ?').run(String(order.name ?? '').trim().slice(0, 40), JSON.stringify(data), order.id)
    return { ok: true }
  },
  remove(id: number) {
    getDb().prepare('DELETE FROM open_orders WHERE id = ?').run(id)
    return { ok: true }
  }
}

// Đơn đang mở chỉ lưu mã món, tên và giá luôn lấy theo món hiện tại.
function toOpenOrder(row: any) {
  const data = JSON.parse(row.data)
  const items = (data.items ?? []).flatMap((item: any) => {
    const product = getSellableProduct(item.productId)
    return product ? [{ productId: product.id, name: product.name, price: product.price, available: product.sellable, quantity: item.quantity, note: item.note }] : []
  })
  return {
    id: row.id,
    name: row.name,
    items,
    promotionId: data.promotionId ?? 0,
    vatPercent: data.vatPercent ?? 0,
    paymentMethod: data.paymentMethod ?? 'cash',
    paymentCode: data.paymentCode ?? '',
    cashReceived: data.cashReceived ?? 0
  }
}

function getSellableProduct(id: number) {
  const product = getDb().prepare('SELECT p.*, c.status category_status FROM products p JOIN categories c ON c.id = p.category_id WHERE p.id = ?').get(id) as any
  return product && { ...product, sellable: product.status === 'active' && product.category_status === 'active' }
}

export const orderService = {
  create(userId: number, payload: { openOrderId: number; items: Array<{ productId: number; quantity: number; note?: string }>; promotionId?: number; paymentMethod?: string; paymentCode?: string; vatPercent?: number; cashReceived?: number }) {
    if (!payload.items.length) throw new Error('Giỏ hàng trống')
    if (payload.items.some(item => !Number.isInteger(item.quantity) || item.quantity < 1)) throw new Error('Số lượng món không hợp lệ')
    const db = getDb()
    const tx = db.transaction(() => {
      const closed = db.prepare('DELETE FROM open_orders WHERE id = ?').run(payload.openOrderId)
      if (closed.changes === 0) throw new Error('Đơn này đã được thanh toán hoặc đã bị xóa')
      const products = payload.items.map(item => {
        const product = getSellableProduct(item.productId)
        if (!product?.sellable) throw new Error(`${product ? `Món "${product.name}"` : 'Món này'} không còn bán, vui lòng bỏ khỏi giỏ hàng`)
        return { ...product, quantity: item.quantity, note: String(item.note ?? '').trim(), subtotal: product.price * item.quantity }
      })
      const subtotal = products.reduce((sum, item) => sum + item.subtotal, 0)
      const promotion = getAppliedPromotion(payload.promotionId)
      const discountAmount = Math.round(subtotal * promotion.percent / 100)
      const afterDiscount = Math.max(0, subtotal - discountAmount)
      const vatPercent = Math.max(0, Math.min(100, Number(payload.vatPercent ?? 0)))
      const vatAmount = Math.round(afterDiscount * vatPercent / 100)
      const total = afterDiscount + vatAmount
      const paymentMethod = normalizePaymentMethod(payload.paymentMethod)
      const paymentCode = ['bank_transfer', 'e_wallet'].includes(paymentMethod) ? String(payload.paymentCode ?? '').replace(/[^A-Za-z0-9]/g, '').slice(0, 25) : ''
      const cashReceived = paymentMethod === 'cash' ? Math.max(0, Math.round(Number(payload.cashReceived) || 0)) : 0
      if (cashReceived > 0 && cashReceived < total) throw new Error('Tiền khách đưa chưa đủ')
      const code = createOrderCode()
      const orderResult = db.prepare('INSERT INTO orders (code,user_id,subtotal,promotion_name,discount_percent,discount_amount,vat_percent,vat_amount,total,payment_method,payment_code,cash_received) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)')
        .run(code, userId, subtotal, promotion.name, promotion.percent, discountAmount, vatPercent, vatAmount, total, paymentMethod, paymentCode, cashReceived)
      const insertItem = db.prepare('INSERT INTO order_items (order_id,product_id,product_name,price,quantity,note,subtotal) VALUES (?,?,?,?,?,?,?)')
      products.forEach(item => insertItem.run(orderResult.lastInsertRowid, item.id, item.name, item.price, item.quantity, item.note, item.subtotal))
      return db.prepare('SELECT * FROM orders WHERE id = ?').get(orderResult.lastInsertRowid)
    })
    return tx()
  },
  list(filters: { date?: string; page?: number } = {}) {
    const { clause, params } = localDateRange(filters.date, filters.date)
    const page = Math.max(1, Math.floor(Number(filters.page) || 1))
    const { total } = getDb().prepare(`SELECT COUNT(*) total FROM orders o ${clause}`).get(...params) as { total: number }
    const rows = getDb().prepare(`SELECT o.*, u.name as user_name FROM orders o JOIN users u ON u.id=o.user_id ${clause} ORDER BY o.created_at DESC, o.id DESC LIMIT ? OFFSET ?`)
      .all(...params, ORDERS_PER_PAGE, (page - 1) * ORDERS_PER_PAGE)
    return { rows, total, pageCount: Math.max(1, Math.ceil(total / ORDERS_PER_PAGE)) }
  },
  detail(id: number) {
    const order = getDb().prepare('SELECT o.*, u.name as user_name, c.name as cancelled_by_name FROM orders o JOIN users u ON u.id=o.user_id LEFT JOIN users c ON c.id=o.cancelled_by WHERE o.id=?').get(id) as any
    if (!order) throw new Error('Không tìm thấy hóa đơn')
    const items = getDb().prepare('SELECT * FROM order_items WHERE order_id=?').all(id)
    return { order, items }
  },
  cancel(userId: number, id: number, reason: string) {
    const cancelReason = String(reason ?? '').trim()
    if (!cancelReason) throw new Error('Vui lòng nhập lý do hủy')
    const result = getDb().prepare("UPDATE orders SET status = 'cancelled', cancel_reason = ?, cancelled_at = CURRENT_TIMESTAMP, cancelled_by = ? WHERE id = ? AND status = 'paid'")
      .run(cancelReason, userId, id)
    if (result.changes === 0) throw new Error('Không tìm thấy hóa đơn hoặc hóa đơn đã được hủy trước đó')
    return orderService.detail(id)
  }
}

function createOrderCode() {
  const row = getDb().prepare("SELECT COALESCE(MAX(CAST(code AS INTEGER)), 0) value FROM orders WHERE code NOT GLOB '*[^0-9]*' AND length(code) BETWEEN 1 AND 7").get() as { value: number }
  return String((row.value || 0) + 1).padStart(6, '0')
}

function normalizePaymentMethod(method = 'cash') {
  const allowed = ['cash', 'bank_transfer', 'card', 'e_wallet', 'other']
  return allowed.includes(method) ? method : 'cash'
}

const periodColumns = {
  hour: "strftime('%H', o.created_at, 'localtime')",
  day: "date(o.created_at, 'localtime')",
  month: "strftime('%Y-%m', o.created_at, 'localtime')"
}

// Mọi số liệu doanh thu chỉ tính hóa đơn chưa bị hủy.
function paidOrders(from: string, to: string) {
  const { clause, params } = localDateRange(from, to)
  return { clause: `${clause} AND o.status = 'paid'`, params }
}

function salesTotals(clause: string, params: string[]) {
  return getDb().prepare(`SELECT COALESCE(SUM(o.total),0) revenue, COALESCE(SUM(o.discount_amount),0) discount, COUNT(*) orders FROM orders o ${clause}`).get(...params) as { revenue: number; discount: number; orders: number }
}

function revenueSeries(from: string, to: string) {
  const unit = unitFor(from, to)
  const { clause, params } = paidOrders(from, to)
  const rows = getDb().prepare(`SELECT ${periodColumns[unit]} period, SUM(o.total) revenue, COUNT(*) orders FROM orders o ${clause} GROUP BY period ORDER BY period`)
    .all(...params) as Array<{ period: string; revenue: number; orders: number }>
  let periods: string[] = []
  if (unit !== 'hour') periods = periodsBetween(from, to, unit)
  else if (rows.length) {
    const first = Number(rows[0].period)
    periods = Array.from({ length: Number(rows[rows.length - 1].period) - first + 1 }, (_, index) => String(first + index).padStart(2, '0'))
  }
  const byPeriod = new Map(rows.map(row => [row.period, row]))
  return { unit, points: periods.map(period => byPeriod.get(period) ?? { period, revenue: 0, orders: 0 }) }
}

function soldProducts(from: string, to: string, limit = -1) {
  const { clause, params } = paidOrders(from, to)
  return getDb().prepare(`SELECT oi.product_id, oi.product_name, SUM(oi.quantity) quantity, SUM(oi.subtotal) gross_revenue FROM order_items oi JOIN orders o ON o.id = oi.order_id ${clause} GROUP BY oi.product_id, oi.product_name ORDER BY quantity DESC LIMIT ?`).all(...params, limit)
}

function previousTotals(from: string, to: string, today: string) {
  const previous = previousRange(from, to)
  // Kỳ hiện tại chưa kết thúc thì kỳ trước cũng chỉ tính tới cùng giờ, nếu không buổi sáng nào cũng thấy "giảm".
  const untilNow = to === today
  const end = untilNow ? `${previous.to} ${new Date().toLocaleTimeString('sv-SE')}` : addDays(previous.to, 1)
  return { ...previous, untilNow, ...salesTotals("WHERE o.created_at >= datetime(?, 'utc') AND o.created_at < datetime(?, 'utc') AND o.status = 'paid'", [previous.from, end]) }
}

export const reportService = {
  summary(filters: { dateFrom?: string; dateTo?: string } = {}) {
    const db = getDb()
    const today = toDay(new Date())
    const firstDay = (db.prepare("SELECT date(MIN(created_at), 'localtime') day FROM orders").get() as { day: string | null }).day
    const from = filters.dateFrom || firstDay || today
    const to = filters.dateTo && filters.dateTo < today ? filters.dateTo : today
    if (from > to) throw new Error('Khoảng ngày không hợp lệ: ngày bắt đầu phải trước ngày kết thúc và không ở tương lai')
    const { clause, params } = paidOrders(from, to)
    const range = localDateRange(from, to)
    return {
      from,
      to,
      overview: salesTotals(clause, params),
      previous: filters.dateFrom ? previousTotals(from, to, today) : null,
      cancelled: db.prepare(`SELECT COALESCE(SUM(o.total),0) amount, COUNT(*) orders FROM orders o ${range.clause} AND o.status = 'cancelled'`).get(...range.params),
      series: revenueSeries(from, to),
      paymentMethods: db.prepare(`SELECT o.payment_method method, SUM(o.total) revenue, COUNT(*) orders FROM orders o ${clause} GROUP BY o.payment_method ORDER BY revenue DESC`).all(...params),
      staff: db.prepare(`SELECT u.id, u.name, SUM(o.total) revenue, COUNT(*) orders FROM orders o JOIN users u ON u.id = o.user_id ${clause} GROUP BY u.id ORDER BY revenue DESC`).all(...params),
      soldProducts: soldProducts(from, to)
    }
  }
}

export const dashboardService = {
  summary() {
    const today = toDay(new Date())
    const { clause, params } = paidOrders(today, today)
    return {
      today: salesTotals(clause, params),
      topProducts: soldProducts(today, today, 5),
      // Chỉ đếm đơn đã có món, bỏ qua tab trống.
      openOrders: (getDb().prepare("SELECT COUNT(*) count FROM open_orders WHERE json_array_length(data, '$.items') > 0").get() as { count: number }).count,
      series: revenueSeries(addDays(today, -6), today)
    }
  }
}
