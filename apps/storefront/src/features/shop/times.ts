type Hours = { opensAt: number; closesAt: number; leadMinutes: number; daysAhead: number }
export type Day = { date: string; label: string; times: { label: string; at: string }[] }

const STEP = 30
const MINUTE = 60_000
const DATE = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' })
const WEEKDAY = new Intl.DateTimeFormat('vi-VN', {
  timeZone: 'Asia/Ho_Chi_Minh',
  weekday: 'short',
  day: 'numeric',
  month: 'numeric',
})
const CLOCK = new Intl.DateTimeFormat('vi-VN', {
  timeZone: 'Asia/Ho_Chi_Minh',
  hour: '2-digit',
  minute: '2-digit',
})

export const clock = (minute: number) =>
  `${String(Math.floor(minute / 60)).padStart(2, '0')}:${String(minute % 60).padStart(2, '0')}`

export const clockAt = (at: string) => CLOCK.format(new Date(at))

/** Trong ngày thì chỉ ghi giờ. */
export function whenOf(at: string, now = new Date()) {
  const date = DATE.format(new Date(at))
  const [, month, day] = date.split('-')
  return date === DATE.format(now) ? clockAt(at) : `${clockAt(at)}, ${day}/${month}`
}

type Booking = Pick<Hours, 'opensAt' | 'closesAt'> & {
  bookingNoticeMinutes: number
  bookingDaysAhead: number
}
/** Giờ khách đặt bàn được, theo mức cửa hàng đặt. */
export const bookingDays = (shop: Booking, now = new Date()) =>
  openDays(
    { ...shop, leadMinutes: shop.bookingNoticeMinutes, daysAhead: shop.bookingDaysAhead },
    now,
  )

/** Giờ hẹn còn chọn được, mỗi nửa giờ. Ngày hết giờ thì bỏ; máy chủ vẫn kiểm lại khi gửi. */
export function openDays(
  { opensAt, closesAt, leadMinutes, daysAhead }: Hours,
  now = new Date(),
): Day[] {
  const earliest = now.getTime() + leadMinutes * MINUTE
  return Array.from({ length: daysAhead }, (_, i) => {
    const day = new Date(now.getTime() + i * 24 * 60 * MINUTE)
    const date = DATE.format(day)
    const midnight = Date.parse(`${date}T00:00:00+07:00`)
    const times: Day['times'] = []
    for (let m = Math.ceil(opensAt / STEP) * STEP; m < closesAt; m += STEP) {
      const at = midnight + m * MINUTE
      if (at >= earliest) times.push({ label: clock(m), at: new Date(at).toISOString() })
    }
    return { date, label: ['Hôm nay', 'Ngày mai'][i] ?? WEEKDAY.format(day), times }
  }).filter((d) => d.times.length > 0)
}
