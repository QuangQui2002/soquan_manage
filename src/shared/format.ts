// SQLite CURRENT_TIMESTAMP lưu giờ UTC dạng "YYYY-MM-DD HH:MM:SS", phải đổi sang giờ máy trước khi hiển thị.
export function formatDateTime(value?: string) {
  if (!value) return ''
  const date = new Date(`${value.replace(' ', 'T')}Z`)
  if (Number.isNaN(date.getTime())) return value
  return date.toLocaleString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false })
}

/** "2026-12-11" -> "11/12/2026" */
export const formatDay = (day: string) => day.split('-').reverse().join('/')
