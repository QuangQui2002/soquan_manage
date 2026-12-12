import { textOn } from './color'

export interface Bank { bin: string; code: string; name: string; color: string }

// Các ngân hàng nhận được chuyển khoản qua VietQR, lấy từ https://api.vietqr.io/v2/banks (11/12/2026).
// Màu là màu chủ đạo trong logo của ngân hàng trên cdn.vietqr.io (12/12/2026).
export const banks: Bank[] = [
  { bin: '970425', code: 'ABB', name: 'ABBANK', color: '#009091' },
  { bin: '970416', code: 'ACB', name: 'ACB', color: '#1f419b' },
  { bin: '970405', code: 'VBA', name: 'Agribank', color: '#af1b3f' },
  { bin: '970409', code: 'BAB', name: 'BacABank', color: '#ce9429' },
  { bin: '970438', code: 'BVB', name: 'BaoVietBank', color: '#0079c2' },
  { bin: '970418', code: 'BIDV', name: 'BIDV', color: '#0c6d6a' },
  { bin: '546034', code: 'CAKE', name: 'CAKE', color: '#ff37a5' },
  { bin: '970444', code: 'CBB', name: 'CBBank', color: '#00512f' },
  { bin: '422589', code: 'CIMB', name: 'CIMB', color: '#76101c' },
  { bin: '970446', code: 'COOPBANK', name: 'COOPBANK', color: '#ed1c24' },
  { bin: '970431', code: 'EIB', name: 'Eximbank', color: '#005d98' },
  { bin: '970437', code: 'HDB', name: 'HDBank', color: '#c9252b' },
  { bin: '970434', code: 'IVB', name: 'IndovinaBank', color: '#0b70b9' },
  { bin: '668888', code: 'KBank', name: 'KBank', color: '#00a950' },
  { bin: '970452', code: 'KLB', name: 'KienLongBank', color: '#f05624' },
  { bin: '970463', code: 'KBHCM', name: 'KookminHCM', color: '#fcaf17' },
  { bin: '970462', code: 'KBHN', name: 'KookminHN', color: '#fcaf17' },
  { bin: '970449', code: 'LPB', name: 'LPBank', color: '#6f3619' },
  { bin: '970422', code: 'MB', name: 'MBBank', color: '#374ba0' },
  { bin: '970414', code: 'MBV', name: 'MBV', color: '#b61d22' },
  { bin: '970426', code: 'MSB', name: 'MSB', color: '#eb2128' },
  { bin: '970428', code: 'NAB', name: 'NamABank', color: '#0072bc' },
  { bin: '970419', code: 'NCB', name: 'NCB', color: '#ed2228' },
  { bin: '970448', code: 'OCB', name: 'OCB', color: '#008c44' },
  { bin: '970430', code: 'PGB', name: 'PGBank', color: '#1d4078' },
  { bin: '970412', code: 'PVCB', name: 'PVcomBank', color: '#0083cb' },
  { bin: '971133', code: 'PVDB', name: 'PVcomBank Pay', color: '#0083cb' },
  { bin: '970403', code: 'STB', name: 'Sacombank', color: '#5f230a' },
  { bin: '970400', code: 'SGICB', name: 'SaigonBank', color: '#005aab' },
  { bin: '970429', code: 'SCB', name: 'SCB', color: '#223e99' },
  { bin: '970440', code: 'SEAB', name: 'SeABank', color: '#d71921' },
  { bin: '970443', code: 'SHB', name: 'SHB', color: '#2e3192' },
  { bin: '970424', code: 'SHBVN', name: 'ShinhanBank', color: '#0046ff' },
  { bin: '970407', code: 'TCB', name: 'Techcombank', color: '#ed1c24' },
  { bin: '963388', code: 'TIMO', name: 'Timo', color: '#ea3402' },
  { bin: '970423', code: 'TPB', name: 'TPBank', color: '#5d2e87' },
  { bin: '546035', code: 'Ubank', name: 'Ubank', color: '#fdb818' },
  { bin: '970441', code: 'VIB', name: 'VIB', color: '#0066b3' },
  { bin: '970427', code: 'VAB', name: 'VietABank', color: '#083f88' },
  { bin: '970433', code: 'VIETBANK', name: 'VietBank', color: '#d3242c' },
  { bin: '970454', code: 'VCCB', name: 'VietCapitalBank', color: '#1e2a7b' },
  { bin: '970436', code: 'VCB', name: 'Vietcombank', color: '#006845' },
  { bin: '970415', code: 'ICB', name: 'VietinBank', color: '#005992' },
  { bin: '970432', code: 'VPB', name: 'VPBank', color: '#00b74f' },
  { bin: '970457', code: 'WVN', name: 'Woori', color: '#0083cb' }
]

// MoMo nhận chuyển khoản liên ngân hàng với số tài khoản chính là số điện thoại.
const MOMO_BIN = '971025'

const MOMO_COLOR = '#a50064'

const normalize = (value = '') => value.toLowerCase().replace(/[^a-z0-9]/g, '')

/** Bản cũ chỉ lưu tên ngân hàng gõ tay, nên thử khớp theo mã hoặc tên khi chưa có BIN. */
export function findBank(settings: Record<string, string>) {
  const name = normalize(settings.bank_name)
  return banks.find(bank => bank.bin === settings.bank_bin)
    ?? banks.find(bank => name !== '' && [normalize(bank.code), normalize(bank.name)].includes(name))
}

const field = (id: string, value: string) => id + String(value.length).padStart(2, '0') + value

function crc16(text: string) {
  let crc = 0xffff
  for (const char of text) {
    crc ^= char.charCodeAt(0) << 8
    for (let bit = 0; bit < 8; bit++) crc = crc & 0x8000 ? (crc << 1) ^ 0x1021 : crc << 1
  }
  return (crc & 0xffff).toString(16).toUpperCase().padStart(4, '0')
}

function createVietQr(bin: string, account: string, amount: number, note: string) {
  const receiver = field('00', 'A000000727') + field('01', field('00', bin) + field('01', account)) + field('02', 'QRIBFTTA')
  const payload = field('00', '01') + field('01', '12') + field('38', receiver) + field('53', '704')
    + (amount > 0 ? field('54', String(amount)) : '') + field('58', 'VN') + field('62', field('08', note)) + '6304'
  return payload + crc16(payload)
}

/** Trả về chuỗi rỗng khi cửa hàng chưa cấu hình đủ thông tin nhận tiền. */
export function createBankQr(settings: Record<string, string>, amount: number, note: string) {
  const bank = findBank(settings)
  const account = (settings.bank_account ?? '').replace(/[^A-Za-z0-9]/g, '')
  return bank && account ? createVietQr(bank.bin, account, amount, note) : ''
}

export function createMomoQr(settings: Record<string, string>, amount: number, note: string) {
  const phone = (settings.momo_phone ?? '').replace(/\D/g, '').replace(/^84(?=\d{9}$)/, '0')
  return /^0\d{9}$/.test(phone) ? createVietQr(MOMO_BIN, phone, amount, note) : ''
}

/** Tên và màu thương hiệu của nơi nhận tiền, để khung mã QR mang màu ngân hàng hoặc ví. */
export function paymentBrand(method: string, settings: Record<string, string>) {
  const bank = method === 'bank_transfer' ? findBank(settings) : undefined
  const brand = method === 'e_wallet' ? { name: 'MoMo', color: MOMO_COLOR } : { name: bank?.name ?? 'Chuyển khoản', color: bank?.color ?? '#006e2f' }
  return { ...brand, text: textOn(brand.color) }
}
