import type { Hours } from '@/api/generated/api'

export const DAYS = [1, 2, 3, 4, 5, 6, 7]
export const dayName = (day: number) => (day === 7 ? 'CN' : `T${day + 1}`)

/** "T2–T6" hay "T7, CN"; cả tuần thì không có gì để nói. */
export function daysLabel(days: number[]): string {
  if (days.length === 7) return ''
  const [first, last] = [days[0] ?? 1, days.at(-1) ?? 7]
  const inARow = days.length > 2 && last - first === days.length - 1
  return inARow ? `${dayName(first)}–${dayName(last)}` : days.map(dayName).join(', ')
}

/** "06:00–10:00 T2–T6". Khách thấy đúng câu này, do máy chủ ghép. */
export const hoursLabel = ({ from, to, days }: Hours) => `${from}–${to} ${daysLabel(days)}`.trim()
