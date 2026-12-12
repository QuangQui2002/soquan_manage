import { inkOn, isHexColor, textOn } from './color'

export const DEFAULT_THEME = '#006e2f'

export const themePresets = [
  { name: 'Xanh lá', color: DEFAULT_THEME },
  { name: 'Nâu cà phê', color: '#6f4e37' },
  { name: 'Cam đất', color: '#b5541c' },
  { name: 'Đỏ đô', color: '#9b1c31' },
  { name: 'Xanh cổ vịt', color: '#0f766e' },
  { name: 'Xanh dương', color: '#1d4ed8' },
  { name: 'Tím', color: '#6d28d9' },
  { name: 'Đen than', color: '#27272a' }
]

/** Đổi màu chủ đạo cho cả app. Các màu nền, viền, chữ phụ trong main.css tự pha theo màu này. */
export function applyTheme(color?: string) {
  const primary = isHexColor(color) ? color!.toLowerCase() : DEFAULT_THEME
  const root = document.documentElement.style
  root.setProperty('--primary', primary)
  root.setProperty('--on-primary', textOn(primary))
  root.setProperty('--primary-ink', inkOn(primary))
  return primary
}
