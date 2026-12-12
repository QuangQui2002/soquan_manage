// Mọi ngày trong file này là ngày địa phương dạng "YYYY-MM-DD".
export type PeriodUnit = 'hour' | 'day' | 'month'

const MAX_DAILY_BARS = 62

const parseDay = (day: string) => new Date(`${day}T00:00:00`)

export const toDay = (date: Date) => date.toLocaleDateString('sv-SE')

export function addDays(day: string, count: number) {
  const date = parseDay(day)
  date.setDate(date.getDate() + count)
  return toDay(date)
}

export const countDays = (from: string, to: string) => Math.round((parseDay(to).getTime() - parseDay(from).getTime()) / 86_400_000) + 1

// Giữ nguyên ngày trong tháng, tháng đích ngắn hơn thì lấy ngày cuối tháng.
function shiftMonths(day: string, count: number) {
  const [year, month, date] = day.split('-').map(Number)
  const lastDate = new Date(year, month + count, 0).getDate()
  return toDay(new Date(year, month - 1 + count, Math.min(date, lastDate)))
}

const isMonthEnd = (day: string) => addDays(day, 1).endsWith('-01')

export function unitFor(from: string, to: string): PeriodUnit {
  const days = countDays(from, to)
  if (days === 1) return 'hour'
  return days <= MAX_DAILY_BARS ? 'day' : 'month'
}

/** Kỳ liền trước để so sánh: tháng so với tháng, năm so với năm, còn lại lấy khoảng cùng số ngày ngay trước đó. */
export function previousRange(from: string, to: string) {
  if (from !== to && from.endsWith('-01-01') && from.slice(0, 4) === to.slice(0, 4) && to.slice(5, 7) !== '01') {
    return { from: shiftMonths(from, -12), to: shiftMonths(to, -12) }
  }
  if (from !== to && from.endsWith('-01') && from.slice(0, 7) === to.slice(0, 7)) {
    return { from: shiftMonths(from, -1), to: isMonthEnd(to) ? addDays(from, -1) : shiftMonths(to, -1) }
  }
  return { from: addDays(from, -countDays(from, to)), to: addDays(from, -1) }
}

/** Danh sách ngày hoặc tháng liên tục trong khoảng, để kỳ không bán được gì vẫn hiện là 0. */
export function periodsBetween(from: string, to: string, unit: 'day' | 'month') {
  const periods: string[] = []
  if (unit === 'day') for (let day = from; day <= to; day = addDays(day, 1)) periods.push(day)
  else for (let day = `${from.slice(0, 7)}-01`; day <= to; day = shiftMonths(day, 1)) periods.push(day.slice(0, 7))
  return periods
}

export function rangePresets(today: string) {
  const monthStart = `${today.slice(0, 7)}-01`
  const lastMonthEnd = addDays(monthStart, -1)
  const yesterday = addDays(today, -1)
  return [
    { label: 'Hôm nay', from: today, to: today },
    { label: 'Hôm qua', from: yesterday, to: yesterday },
    { label: '7 ngày', from: addDays(today, -6), to: today },
    { label: 'Tháng này', from: monthStart, to: today },
    { label: 'Tháng trước', from: `${lastMonthEnd.slice(0, 7)}-01`, to: lastMonthEnd },
    { label: 'Năm nay', from: `${today.slice(0, 4)}-01-01`, to: today },
    { label: 'Tất cả', from: '', to: '' }
  ]
}
