import { app, BrowserWindow, dialog, ipcMain } from 'electron'
import { extname, join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { copyFileSync, mkdirSync, readFileSync } from 'node:fs'
import isDev from 'electron-is-dev'
import { closeDatabase, getDatabasePath, getDb, initDatabase } from '../database/index.js'
import { authService, categoryService, dashboardService, orderService, productService, reportService, settingsService, userService } from '../services/index.js'

const __dirname = fileURLToPath(new URL('.', import.meta.url))
let mainWindow: BrowserWindow | null = null

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1440,
    height: 920,
    minWidth: 1180,
    minHeight: 760,
    backgroundColor: '#f3fcef',
    title: 'Sổ Quán',
    webPreferences: { preload: join(__dirname, 'preload.cjs'), contextIsolation: true, nodeIntegration: false }
  })
  if (isDev) mainWindow.loadURL('http://127.0.0.1:5173')
  else mainWindow.loadFile(join(__dirname, '../../dist/index.html'))
}

function handle(channel: string, fn: (...args: any[]) => any) {
  ipcMain.handle(channel, async (_event, ...args) => fn(...args))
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
    </section>
    <section class="meta">
      <div class="line"><span>M\u00e3 h\u00f3a \u0111\u01a1n</span><b>${escapeHtml(order.code)}</b></div>
      <div class="line"><span>Th\u1eddi gian</span><span>${escapeHtml(order.created_at)}</span></div>
      <div class="line"><span>Nh\u00e2n vi\u00ean</span><span>${escapeHtml(order.user_name)}</span></div>
      <div class="line"><span>Thanh to\u00e1n</span><span>${escapeHtml(methodLabel(order.payment_method))}</span></div>
    </section>
    <table>
      <thead><tr><th>M\u00f3n</th><th class="center">SL</th><th class="right">Ti\u1ec1n</th></tr></thead>
      <tbody>${rows}</tbody>
    </table>
    <section class="total-box">
      <div class="line"><span>T\u1ea1m t\u00ednh</span><span>${money(order.subtotal)}</span></div>
      <div class="line"><span>Khuy\u1ebfn m\u00e3i ${Number(order.discount_percent) || 0}%</span><span>${money(order.discount_amount)}</span></div>
      <div class="line"><span>VAT ${Number(order.vat_percent) || 0}%</span><span>${money(order.vat_amount)}</span></div>
      <div class="line grand"><span>T\u1ed5ng c\u1ed9ng</span><span>${money(order.total)}</span></div>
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

async function backupDatabase() {
  if (!mainWindow) return null
  const result = await dialog.showSaveDialog(mainWindow, {
    title: 'Backup database',
    defaultPath: `so-quan-backup-${new Date().toISOString().slice(0, 10)}.sqlite`,
    filters: [{ name: 'SQLite Database', extensions: ['sqlite', 'db'] }]
  })
  if (result.canceled || !result.filePath) return { ok: false, canceled: true }
  await (getDb() as any).backup(result.filePath)
  return { ok: true, path: result.filePath }
}

async function restoreDatabase() {
  if (!mainWindow) return null
  const result = await dialog.showOpenDialog(mainWindow, {
    title: 'Restore database',
    properties: ['openFile'],
    filters: [{ name: 'SQLite Database', extensions: ['sqlite', 'db'] }]
  })
  if (result.canceled || !result.filePaths[0]) return { ok: false, canceled: true }
  const target = getDatabasePath()
  closeDatabase()
  copyFileSync(result.filePaths[0], target)
  initDatabase()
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

app.whenReady().then(() => {
  initDatabase()
  handle('auth:login', authService.login)
  handle('users:list', userService.list)
  handle('users:create', userService.create)
  handle('users:update', userService.update)
  handle('users:remove', userService.remove)
  handle('users:activate', userService.activate)
  handle('users:resetPassword', userService.resetPassword)
  handle('settings:get', settingsService.get)
  handle('settings:update', settingsService.update)
  handle('printers:list', listPrinters)
  handle('backup:create', backupDatabase)
  handle('backup:restore', restoreDatabase)
  handle('categories:list', categoryService.list)
  handle('categories:create', categoryService.create)
  handle('categories:update', categoryService.update)
  handle('categories:remove', categoryService.remove)
  handle('categories:activate', categoryService.activate)
  handle('products:list', productService.list)
  handle('products:create', productService.create)
  handle('products:update', productService.update)
  handle('products:remove', productService.remove)
  handle('products:activate', productService.activate)
  handle('images:selectProduct', selectProductImage)
  handle('images:selectLogo', selectStoreLogo)
  handle('images:resolveProduct', resolveProductImage)
  handle('orders:create', orderService.create)
  handle('orders:list', orderService.list)
  handle('orders:detail', orderService.detail)
  handle('dashboard:summary', dashboardService.summary)
  handle('reports:summary', reportService.summary)
  handle('print:receipt', printReceipt)
  createWindow()
})

app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit() })
app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow() })


