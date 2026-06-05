import QRCode from 'qrcode'

function escapeWifi(value = '') {
  return value.replace(/([\\;,:\"])/g, '\\$1')
}

export function createWifiQrValue(name = '', password = '') {
  if (!name && !password) return ''
  return `WIFI:T:WPA;S:${escapeWifi(name)};P:${escapeWifi(password)};;`
}

export async function createWifiQrDataUrl(settings: Record<string, string>) {
  const value = createWifiQrValue(settings.wifi_name, settings.wifi_password)
  const wifi_qr = value ? await QRCode.toDataURL(value, { width: 150, margin: 1, errorCorrectionLevel: 'M' }) : ''
  return { ...settings, wifi_qr }
}
