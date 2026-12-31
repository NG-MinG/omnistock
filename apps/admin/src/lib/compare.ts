import type { HourView } from '@/api/generated/api'
import { dayCloses } from './format'

/** Cửa hàng đóng sổ sau nửa đêm, nên 1 giờ sáng đứng sau 23 giờ. */
export const placeOf = (hour: number) => (hour + 24 - dayCloses()) % 24

/** Mấy giờ ở Việt Nam. */
export const hourNow = (now = Date.now()) => (new Date(now).getUTCHours() + 7) % 24

/**
 * Bán hơn hay kém bao nhiêu phần trăm so với cùng ngày tuần trước.
 * Đang trong ngày (`until` là giờ hiện tại) thì chỉ so các giờ đã qua hẳn, để buổi sáng không bị so với cả ngày.
 * Tuần trước không bán gì thì không có gì để so.
 */
export function changeFrom(before: HourView[], now: HourView[], until?: number): number | null {
  const sold = (hours: HourView[]) =>
    hours
      .filter((h) => until === undefined || placeOf(h.hour) < placeOf(until))
      .reduce((sum, h) => sum + h.sales, 0)
  const base = sold(before)
  return base > 0 ? Math.round(((sold(now) - base) / base) * 100) : null
}
