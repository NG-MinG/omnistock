import { businessDay, dayCloses, formatDay, shiftDay } from '@/lib/format'

/** Giờ này còn thuộc ngày kinh doanh hôm trước: "00:30" ở cửa hàng chốt ngày lúc 4 giờ. */
const pastMidnight = (clock: string) => Number(clock.slice(0, 2)) < dayCloses()

/** Ngày kinh doanh "2026-12-24" và "19:15" ở cửa hàng thành giờ gửi máy chủ. */
export const startOf = (day: string, clock: string) =>
  new Date(`${pastMidnight(clock) ? shiftDay(day, 1) : day}T${clock}:00+07:00`).toISOString()

const FIRST = 5
/**
 * Giờ hẹn được trong một ngày kinh doanh, mỗi 15 phút: từ 05:00 (hoặc giờ chốt ngày nếu muộn hơn)
 * qua nửa đêm tới giờ chốt ngày. Hôm nay thì chỉ còn giờ chưa qua. `keep` luôn có mặt.
 */
export function slots(day: string, keep: string, now = Date.now()) {
  const hours = [
    ...Array.from({ length: 24 }, (_, h) => h).filter((h) => h >= Math.max(FIRST, dayCloses())),
    ...Array.from({ length: dayCloses() }, (_, h) => h),
  ]
  const all = hours.flatMap((h) =>
    ['00', '15', '30', '45'].map((m) => `${String(h).padStart(2, '0')}:${m}`),
  )
  const open = day === businessDay(now) ? all.filter((c) => Date.parse(startOf(day, c)) > now) : all
  const next = formatDay(shiftDay(day, 1)).slice(0, 5)
  return (keep && !open.includes(keep) ? [keep, ...open] : open).map((clock) => ({
    value: clock,
    label: pastMidnight(clock) ? `${clock} (${next})` : clock,
  }))
}
