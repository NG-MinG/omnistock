import { formatDay, shiftDay } from '@/lib/format'

export type Period = { from: string; to: string }

/** Máy chủ nhận nhiều nhất từng này ngày một lần. */
export const LONGEST = 93

const monthStart = (day: string) => `${day.slice(0, 8)}01`

export function presets(today: string): (Period & { label: string })[] {
  const sinceMonday = (new Date(today).getUTCDay() + 6) % 7
  const endOfLast = shiftDay(monthStart(today), -1)
  return [
    { label: '7 ngày qua', from: shiftDay(today, -6), to: today },
    { label: '30 ngày qua', from: shiftDay(today, -29), to: today },
    { label: 'Tuần này', from: shiftDay(today, -sinceMonday), to: today },
    { label: 'Tháng này', from: monthStart(today), to: today },
    { label: 'Tháng trước', from: monthStart(endOfLast), to: endOfLast },
  ]
}

export const daysIn = ({ from, to }: Period) =>
  Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000) + 1

export const eachDay = (period: Period) =>
  Array.from({ length: daysIn(period) }, (_, i) => shiftDay(period.from, i))

/** Khoảng đọc từ địa chỉ trang; sai hay quá dài thì về 7 ngày qua. */
export function readPeriod(from: string | undefined, to: string | undefined, today: string) {
  const fits = (day?: string): day is string =>
    !!day && /^\d{4}-\d{2}-\d{2}$/.test(day) && !Number.isNaN(Date.parse(day)) && day <= today
  if (fits(from) && fits(to) && from <= to && daysIn({ from, to }) <= LONGEST) return { from, to }
  return { from: shiftDay(today, -6), to: today }
}

const short = (day: string) => formatDay(day).slice(0, 5)
/** "17/12 – 23/12", khác năm nay thì kèm năm. */
export function periodText({ from, to }: Period, today: string) {
  const text = from.slice(0, 4) === today.slice(0, 4) ? short : formatDay
  return from === to ? text(from) : `${text(from)} – ${text(to)}`
}

type Sold = { orders: number; sales: number }
export type Span = Period & Sold

/** Ít ngày thì mỗi cột một ngày; nhiều thì gộp theo tuần, bắt đầu từ thứ Hai. */
export function spans(
  period: Period,
  days: (Sold & { date: string })[],
  mostBars: number,
): { weekly: boolean; bars: Span[] } {
  const sold = new Map(days.map((d) => [d.date, d]))
  const all: Span[] = eachDay(period).map((day) => {
    const { orders = 0, sales = 0 } = sold.get(day) ?? {}
    return { from: day, to: day, orders, sales }
  })
  if (all.length <= mostBars) return { weekly: false, bars: all }
  const weeks: Span[] = []
  for (const day of all) {
    const week = weeks.at(-1)
    if (!week || new Date(day.from).getUTCDay() === 1) weeks.push(day)
    else {
      week.to = day.to
      week.orders += day.orders
      week.sales += day.sales
    }
  }
  return { weekly: true, bars: weeks }
}

/** Hơn kém bao nhiêu phần trăm. Kỳ trước không bán gì thì không có gì để so. */
export const changeOf = (before: number, now: number) =>
  before > 0 ? Math.round(((now - before) / before) * 100) : null
