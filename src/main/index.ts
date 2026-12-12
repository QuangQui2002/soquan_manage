import { app, BrowserWindow, dialog, ipcMain } from 'electron'
import { extname, join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { copyFileSync, mkdirSync, readFileSync } from 'node:fs'
import isDev from 'electron-is-dev'
import { backupDatabase, imageExtensions, initDatabase, restoreDatabase } from '../database/index.js'
import { authService, categoryService, dashboardService, openOrderService, orderService, productService, promotionService, reportService, settingsService, userService } from '../services/index.js'
import { formatDateTime } from '../shared/format.js'

const __dirname = fileURLToPath(new URL('.', import.meta.url))
let mainWindow: BrowserWindow | null = null

// Để ô chọn ngày hiện theo kiểu ngày/tháng/năm.
app.commandLine.appendSwitch('lang', 'vi')

// Phiên đăng nhập do main process giữ, renderer không tự khai được mình là ai.
type Access = 'public' | 'staff' | 'admin'
let session: { userId: number; mustChangePassword: boolean } | null = null

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1440,
    height: 920,
    minWidth: 1180,
    minHeight: 760,
    backgroundColor: '#f3fcef',
    title: 'Sổ Quán',
    webPreferences: { preload: join(__dirname, 'preload.cjs'), contextIsolation: true, nodeIntegration: false, devTools: isDev }
  })
  if (isDev) mainWindow.loadURL('http://127.0.0.1:5173')
  else mainWindow.loadFile(join(__dirname, '../../dist/index.html'))
}

function currentUser() {
  const user = session && authService.findActive(session.userId)
  return user ? { ...user, must_change_password: session!.mustChangePassword } : null
}

function requireAccess(access: Access) {
  if (access === 'public') return
  const user = currentUser()
  if (!user) throw new Error('Phiên đăng nhập đã hết hoặc tài khoản đã bị khóa, vui lòng đăng nhập lại')
  if (user.must_change_password) throw new Error('Vui lòng đổi mật khẩu mặc định trước khi sử dụng')
  if (access === 'admin' && user.role !== 'admin') throw new Error('Chỉ admin mới được thực hiện thao tác này')
}

function handle(channel: string, access: Access, fn: (...args: any[]) => any) {
  ipcMain.handle(channel, async (_event, ...args) => {
    requireAccess(access)
    return fn(...args)
  })
}

function changeDefaultPassword(password: string) {
  if (!currentUser()?.must_change_password) throw new Error('Tài khoản này không cần đổi mật khẩu mặc định')
  authService.replaceDefaultPassword(session!.userId, password)
  session!.mustChangePassword = false
  return currentUser()
}

function readSettings() {
  const settings = settingsService.get()
  const user = currentUser()
  if (user && !user.must_change_password) return settings
  // Màn đăng nhập chỉ cần thông tin nhận diện cửa hàng, không cần Wi-Fi hay tài khoản ngân hàng.
  const publicKeys = ['store_name', 'store_logo', 'store_cover', 'setup_completed', 'theme_color']
  return Object.fromEntries(publicKeys.map(key => [key, settings[key] ?? '']))
}

function reloadMainWindow() {
  if (mainWindow && !mainWindow.isDestroyed()) mainWindow.reload()
}

async function selectProductImage() {
  if (!mainWindow) return null
  const result = await dialog.showOpenDialog(mainWindow, {
    title: 'Select product image',
    properties: ['openFile'],
    filters: [{ name: 'Images', extensions: ['jpg', 'jpeg', 'png', 'webp', 'gif'] }]
  })
  if (result.canceled || !result.filePaths[0]) return null

  const source = result.filePaths[0]
  const imagesDir = join(app.getPath('userData'), 'images')
  mkdirSync(imagesDir, { recursive: true })
  const fileName = `product-${Date.now()}-${Math.random().toString(36).slice(2)}${extname(source).toLowerCase()}`
  const target = join(imagesDir, fileName)
  copyFileSync(source, target)
  return pathToFileURL(target).toString()
}

async function selectStoreLogo() {
  if (!mainWindow) return null
  const result = await dialog.showOpenDialog(mainWindow, {
    title: 'Select store logo',
    properties: ['openFile'],
    filters: [{ name: 'Images', extensions: ['jpg', 'jpeg', 'png', 'webp', 'gif'] }]
  })
  if (result.canceled || !result.filePaths[0]) return null
  const source = result.filePaths[0]
  const imagesDir = join(app.getPath('userData'), 'images')
  mkdirSync(imagesDir, { recursive: true })
  const fileName = `store-logo-${Date.now()}${extname(source).toLowerCase()}`
  const target = join(imagesDir, fileName)
  copyFileSync(source, target)
  return pathToFileURL(target).toString()
}

function imageMimeType(filePath: string) {
  const ext = extname(filePath).toLowerCase()
  if (ext === '.jpg' || ext === '.jpeg') return 'image/jpeg'
  if (ext === '.png') return 'image/png'
  if (ext === '.webp') return 'image/webp'
  if (ext === '.gif') return 'image/gif'
  return 'application/octet-stream'
}

function resolveProductImage(image?: string) {
  if (!image || !image.startsWith('file://')) return image ?? ''
  const filePath = fileURLToPath(image)
  if (!imageExtensions.includes(extname(filePath).toLowerCase())) return ''
  const buffer = readFileSync(filePath)
  return `data:${imageMimeType(filePath)};base64,${buffer.toString('base64')}`
}

function escapeHtml(value: unknown) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;')
}

function money(value: number) {
  return new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(Number(value) || 0)
}

function methodLabel(method: string) {
  const labels: Record<string, string> = { cash: 'Tiền mặt', bank_transfer: 'Chuyển khoản', card: 'Cà thẻ', e_wallet: 'Ví điện tử', other: 'Khác' }
  return labels[method] || method
}

function receiptHtml(payload: any) {
  const order = payload.order || {}
  const items = payload.items || []
  const settings = payload.settings || {}
  const storeName = settings.store_name || 'S\u1ed5 Qu\u00e1n'
  const storeAddress = settings.store_address || ''
  const wifiName = settings.wifi_name || ''
  const wifiPassword = settings.wifi_password || ''
  const wifiQr = settings.wifi_qr || ''
  const rows = items.map((item: any) => {
    const note = item.note ? '<small>Ghi ch\u00fa: ' + escapeHtml(item.note) + '</small>' : ''
    return '<tr><td><b>' + escapeHtml(item.product_name) + '</b>' + note + '</td><td class="center">' + (Number(item.quantity) || 0) + '</td><td class="right">' + money(item.subtotal) + '</td></tr>'
  }).join('')

  return `<!doctype html>
<html lang="vi">
<head>
  <meta charset="UTF-8" />
  <title>H\u00f3a \u0111\u01a1n ${escapeHtml(order.code)}</title>
  <style>
    @page { size: 80mm auto; margin: 6mm; }
    * { box-sizing: border-box; }
    body { margin: 0; color: #111; font-family: Arial, sans-serif; font-size: 12px; }
    .receipt { width: 100%; }
    .head { text-align: center; padding-bottom: 10px; border-bottom: 1px dashed #999; }
    .head h1 { margin: 0 0 4px; font-size: 20px; }
    .head p { margin: 2px 0; color: #444; }
    .head .address { font-size: 10px; line-height: 1.25; color: #666; font-weight: 600; }
    .head .cancelled { margin-top: 6px; padding: 4px; border: 2px solid #111; color: #111; font-size: 16px; font-weight: 800; }
    .meta, .total-box { padding: 10px 0; border-bottom: 1px dashed #999; display: grid; gap: 5px; }
    .line { display: flex; justify-content: space-between; gap: 10px; }
    table { width: 100%; border-collapse: collapse; margin: 8px 0; }
    th { text-align: left; border-bottom: 1px solid #ddd; padding: 5px 0; }
    td { vertical-align: top; padding: 6px 0; border-bottom: 1px dotted #ddd; }
    small { display: block; color: #555; margin-top: 3px; font-weight: 400; }
    .center { text-align: center; }
    .right { text-align: right; }
    .grand { font-size: 16px; font-weight: 800; }
    .wifi { text-align: center; padding-top: 10px; display: grid; gap: 2px; }
    .wifi span { display: block; color: #333; }
    .wifi img { width: 96px; height: 96px; margin: 6px auto 0; display: block; }
    .thanks { text-align: center; padding-top: 12px; font-weight: 700; }
    @media print { body { print-color-adjust: exact; -webkit-print-color-adjust: exact; } }
  </style>
</head>
<body>
  <main class="receipt">
    <section class="head">
      <h1>${escapeHtml(storeName)}</h1>
      ${storeAddress ? `<p class="address">${escapeHtml(storeAddress)}</p>` : ''}
      <p>H\u00d3A \u0110\u01a0N B\u00c1N H\u00c0NG</p>
      ${order.status === 'cancelled' ? '<p class="cancelled">ĐÃ HỦY</p>' : ''}
    </section>
    <section class="meta">
      <div class="line"><span>M\u00e3 h\u00f3a \u0111\u01a1n</span><b>${escapeHtml(order.code)}</b></div>
      <div class="line"><span>Th\u1eddi gian</span><span>${escapeHtml(formatDateTime(order.created_at))}</span></div>
      <div class="line"><span>Nh\u00e2n vi\u00ean</span><span>${escapeHtml(order.user_name)}</span></div>
      <div class="line"><span>Thanh to\u00e1n</span><span>${escapeHtml(methodLabel(order.payment_method))}</span></div>
    </section>
    <table>
      <thead><tr><th>M\u00f3n</th><th class="center">SL</th><th class="right">Ti\u1ec1n</th></tr></thead>
      <tbody>${rows}</tbody>
    </table>
    <section class="total-box">
      <div class="line"><span>T\u1ea1m t\u00ednh</span><span>${money(order.subtotal)}</span></div>
      <div class="line"><span>Khuy\u1ebfn m\u00e3i ${Number(order.discount_percent) || 0}%${order.promotion_name ? `<small>${escapeHtml(order.promotion_name)}</small>` : ''}</span><span>${money(order.discount_amount)}</span></div>
      <div class="line"><span>VAT ${Number(order.vat_percent) || 0}%</span><span>${money(order.vat_amount)}</span></div>
      <div class="line grand"><span>T\u1ed5ng c\u1ed9ng</span><span>${money(order.total)}</span></div>
      ${order.cash_received ? `<div class="line"><span>Khách đưa</span><span>${money(order.cash_received)}</span></div><div class="line"><span>Tiền thối</span><span>${money(order.cash_received - order.total)}</span></div>` : ''}
    </section>
    ${wifiName || wifiPassword ? `<div class="wifi"><b>Wi-Fi</b><span>${escapeHtml(wifiName)}</span>${wifiPassword ? `<span>M\u1eadt kh\u1ea9u: ${escapeHtml(wifiPassword)}</span>` : ''}${wifiQr ? `<img src="${escapeHtml(wifiQr)}" alt="Wi-Fi QR" />` : ''}</div>` : ''}
    <div class="thanks">C\u1ea3m \u01a1n qu\u00fd kh\u00e1ch!</div>
  </main>
</body>
</html>`
}

async function listPrinters() {
  if (!mainWindow) return []
  return mainWindow.webContents.getPrintersAsync()
}

async function chooseAndBackup() {
  if (!mainWindow) return null
  const result = await dialog.showSaveDialog(mainWindow, {
    title: 'Backup database',
    defaultPath: `so-quan-backup-${new Date().toLocaleDateString('sv-SE')}.sqlite`,
    filters: [{ name: 'SQLite Database', extensions: ['sqlite', 'db'] }]
  })
  if (result.canceled || !result.filePath) return { ok: false, canceled: true }
  await backupDatabase(result.filePath)
  return { ok: true, path: result.filePath }
}

async function chooseAndRestore() {
  if (!mainWindow) return null
  const result = await dialog.showOpenDialog(mainWindow, {
    title: 'Restore database',
    properties: ['openFile'],
    filters: [{ name: 'SQLite Database', extensions: ['sqlite', 'db'] }]
  })
  if (result.canceled || !result.filePaths[0]) return { ok: false, canceled: true }
  const previousPath = await restoreDatabase(result.filePaths[0])
  session = null
  await dialog.showMessageBox(mainWindow, {
    type: 'info',
    title: 'Khôi phục dữ liệu',
    message: 'Đã khôi phục dữ liệu. Vui lòng đăng nhập lại.',
    detail: `Dữ liệu trước khi khôi phục được lưu tại:\n${previousPath}`
  })
  reloadMainWindow()
  return { ok: true }
}

async function printReceipt(payload: any) {
  const printWindow = new BrowserWindow({ show: false, webPreferences: { contextIsolation: true, nodeIntegration: false } })
  try {
    await printWindow.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(receiptHtml(payload))}`)
    const result = await new Promise<{ ok: boolean; canceled?: boolean }>((resolve, reject) => {
      printWindow.webContents.print({ silent: payload.settings?.print_silent === 'true', deviceName: payload.settings?.printer_name || undefined, printBackground: true }, (success, failureReason) => {
        if (success) resolve({ ok: true })
        else if ((failureReason || '').toLowerCase().includes('cancel')) resolve({ ok: false, canceled: true })
        else reject(new Error(failureReason || 'Không in được hóa đơn'))
      })
    })
    return result
  } finally {
    if (!printWindow.isDestroyed()) printWindow.close()
  }
}

function registerHandlers() {
  handle('auth:login', 'public', (username: string, password: string) => {
    session = null
    const user = authService.login(username, password)
    session = { userId: user.id, mustChangePassword: user.must_change_password }
    return user
  })
  handle('auth:logout', 'public', () => { session = null })
  handle('auth:current', 'public', currentUser)
  handle('auth:changePassword', 'public', changeDefaultPassword)
  handle('settings:get', 'public', readSettings)
  handle('images:resolveProduct', 'public', resolveProductImage)

  handle('categories:list', 'staff', categoryService.list)
  handle('products:list', 'staff', productService.list)
  handle('promotions:list', 'staff', promotionService.list)
  handle('openOrders:list', 'staff', openOrderService.list)
  handle('openOrders:create', 'staff', openOrderService.create)
  handle('openOrders:save', 'staff', openOrderService.save)
  handle('openOrders:remove', 'staff', openOrderService.remove)
  handle('orders:create', 'staff', (payload: any) => orderService.create(session!.userId, payload))
  handle('orders:list', 'staff', orderService.list)
  handle('orders:detail', 'staff', orderService.detail)
  handle('print:receipt', 'staff', printReceipt)

  handle('orders:cancel', 'admin', (id: number, reason: string) => orderService.cancel(session!.userId, id, reason))
  handle('users:list', 'admin', userService.list)
  handle('users:create', 'admin', userService.create)
  handle('users:update', 'admin', userService.update)
  handle('users:remove', 'admin', userService.remove)
  handle('users:activate', 'admin', userService.activate)
  handle('users:resetPassword', 'admin', userService.resetPassword)
  handle('settings:update', 'admin', settingsService.update)
  handle('printers:list', 'admin', listPrinters)
  handle('backup:create', 'admin', chooseAndBackup)
  handle('backup:restore', 'admin', chooseAndRestore)
  handle('categories:create', 'admin', categoryService.create)
  handle('categories:update', 'admin', categoryService.update)
  handle('categories:remove', 'admin', categoryService.remove)
  handle('categories:activate', 'admin', categoryService.activate)
  handle('products:create', 'admin', productService.create)
  handle('products:update', 'admin', productService.update)
  handle('products:remove', 'admin', productService.remove)
  handle('products:activate', 'admin', productService.activate)
  handle('promotions:create', 'admin', promotionService.create)
  handle('promotions:update', 'admin', promotionService.update)
  handle('promotions:remove', 'admin', promotionService.remove)
  handle('promotions:activate', 'admin', promotionService.activate)
  handle('images:selectProduct', 'admin', selectProductImage)
  handle('images:selectLogo', 'admin', selectStoreLogo)
  handle('dashboard:summary', 'admin', dashboardService.summary)
  handle('reports:summary', 'admin', reportService.summary)
}

app.whenReady().then(() => {
  try {
    initDatabase()
  } catch (error: any) {
    dialog.showErrorBox('Sổ Quán không mở được dữ liệu', `${error.message}\n\nThư mục dữ liệu: ${join(app.getPath('userData'), 'data')}`)
    app.quit()
    return
  }
  registerHandlers()
  createWindow()
})

app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit() })
app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow() })
