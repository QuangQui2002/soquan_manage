// Các phép tính màu dùng chung: chọn màu chữ đọc rõ trên nền màu, và đọc màu chủ đạo của logo.
const DARK_TEXT = '#161816'

export const isHexColor = (value?: string) => /^#[0-9a-f]{6}$/i.test(value ?? '')

const channels = (hex: string) => (hex.match(/\w\w/g) ?? []).map(part => parseInt(part, 16))
const toHex = (values: number[]) => '#' + values.map(value => Math.round(value).toString(16).padStart(2, '0')).join('')

function luminance(hex: string) {
  const [r, g, b] = channels(hex).map(value => {
    const ratio = value / 255
    return ratio <= 0.04045 ? ratio / 12.92 : ((ratio + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

export function contrast(a: string, b: string) {
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (light + 0.05) / (dark + 0.05)
}

/** Chữ trắng hay chữ tối, chọn bên nào đọc rõ hơn trên nền màu này. */
export const textOn = (color: string) => contrast(color, '#ffffff') >= contrast(color, DARK_TEXT) ? '#ffffff' : DARK_TEXT

/** Màu dùng làm chữ trên nền trắng: màu sáng như vàng được pha tối dần tới khi đủ tương phản 4,5:1. */
export function inkOn(color: string) {
  const base = channels(color)
  for (let dark = 0; dark <= 1; dark += 0.05) {
    const ink = toHex(base.map(value => value * (1 - dark)))
    if (contrast(ink, '#ffffff') >= 4.5) return ink
  }
  return DARK_TEXT
}

/** Màu đậm xuất hiện nhiều nhất trong ảnh, bỏ qua nền trắng, đen và xám. Trả về chuỗi rỗng nếu ảnh không có màu. */
export function dominantColor(src: string) {
  return new Promise<string>(resolve => {
    const image = new Image()
    image.onerror = () => resolve('')
    image.onload = () => {
      const size = 64
      const canvas = document.createElement('canvas')
      canvas.width = size
      canvas.height = size
      const context = canvas.getContext('2d', { willReadFrequently: true })
      if (!context) return resolve('')
      context.drawImage(image, 0, 0, size, size)
      let pixels: Uint8ClampedArray
      try {
        pixels = context.getImageData(0, 0, size, size).data
      } catch {
        return resolve('')
      }
      const buckets = new Map<string, { count: number; sum: number[] }>()
      for (let i = 0; i < pixels.length; i += 4) {
        const [r, g, b, a] = [pixels[i], pixels[i + 1], pixels[i + 2], pixels[i + 3]]
        if (a < 200 || Math.max(r, g, b) - Math.min(r, g, b) < 40 || Math.max(r, g, b) < 40) continue
        const key = `${r >> 4},${g >> 4},${b >> 4}`
        const bucket = buckets.get(key) ?? { count: 0, sum: [0, 0, 0] }
        bucket.count++
        bucket.sum = [bucket.sum[0] + r, bucket.sum[1] + g, bucket.sum[2] + b]
        buckets.set(key, bucket)
      }
      const top = [...buckets.values()].sort((x, y) => y.count - x.count)[0]
      resolve(top && top.count > size * size * 0.03 ? toHex(top.sum.map(value => value / top.count)) : '')
    }
    image.src = src
  })
}
