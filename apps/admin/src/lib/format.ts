export { formatKm, formatVnd, searchKey } from '@omnistock/shared/format'

const NUMBER = new Intl.NumberFormat('vi-VN')
const DATE_TIME = new Intl.DateTimeFormat('vi-VN', {
  timeZone: 'Asia/Ho_Chi_Minh',
  dateStyle: 'short',
  timeStyle: 'short',
})

const TIME = new Intl.DateTimeFormat('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh', timeStyle: 'short' })
const ISO_DAY = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' })

export const formatTime = (iso: string) => TIME.format(new Date(iso))
/** "2026-12-22" -> "22/12/2026" */
export const formatDay = (day: string) => day.split('-').reverse().join('/')
const WEEKDAY = new Intl.DateTimeFormat('vi-VN', { weekday: 'long', timeZone: 'UTC' })
/** "2026-12-23" -> "Thứ Tư" */
export const weekday = (day: string) => WEEKDAY.format(Date.parse(day))

/** Giờ chốt ngày của cửa hàng đang mở, đặt cùng lúc với `speakAs`. Ngoài cửa hàng thì theo mặc định. */
let dayClosesAt = 4
export const closeDaysAt = (hour: number) => {
  dayClosesAt = hour
}
export const dayCloses = () => dayClosesAt
/** 4 -> "04:00" */
export const formatHour = (hour: number) => `${String(hour).padStart(2, '0')}:00`
/** Ngày kinh doanh theo giờ Việt Nam, chốt cùng giờ với máy chủ. */
export const businessDay = (now = Date.now()) => ISO_DAY.format(now - dayClosesAt * 3_600_000)
export const shiftDay = (day: string, by: number) =>
  new Date(Date.parse(day) + by * 86_400_000).toISOString().slice(0, 10)

/** Ngày trên lịch Việt Nam lúc đó, không phải ngày kinh doanh. */
export const calendarDay = (at: string | number = Date.now()) => ISO_DAY.format(new Date(at))

export const formatDigits = (amount: number) => NUMBER.format(amount)
export const formatDateTime = (iso: string) => DATE_TIME.format(new Date(iso))

/** Đã bao lâu: "12 phút", "1 giờ 05". Chưa tới một phút thì null để nơi gọi tự nói. */
export function elapsed(since: string, now = Date.now()): string | null {
  const minutes = Math.floor((now - Date.parse(since)) / 60_000)
  if (minutes < 1) return null
  if (minutes < 60) return `${minutes} phút`
  return `${Math.floor(minutes / 60)} giờ ${String(minutes % 60).padStart(2, '0')}`
}

/** Bản gọn cho ô nhỏ: "48′", "1h35". Dưới một phút thì "0′". */
export function shortElapsed(since: string, now = Date.now()): string {
  const minutes = Math.max(0, Math.floor((now - Date.parse(since)) / 60_000))
  if (minutes < 60) return `${minutes}′`
  return `${Math.floor(minutes / 60)}h${String(minutes % 60).padStart(2, '0')}`
}

/** "45.000đ" -> 45000. Trống hoặc quá lớn -> null. */
export function parseVnd(text: string): number | null {
  const digits = text.replace(/\D/g, '')
  const amount = Number(digits)
  return digits && Number.isSafeInteger(amount) ? amount : null
}

const DATE = new Intl.DateTimeFormat('vi-VN', {
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  timeZone: 'Asia/Ho_Chi_Minh',
})
export const formatDate = (iso: string) => DATE.format(new Date(iso))

/** "Cơm gà, 2 × Coca": những gì khách nhận trong một combo. */
export const partsLabel = (parts: { name: string; quantity: number }[]) =>
  parts.map((p) => (p.quantity === 1 ? p.name : `${p.quantity} × ${p.name}`)).join(', ')
