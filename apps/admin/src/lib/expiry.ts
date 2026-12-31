const TODAY = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' })
const DAY = 86_400_000

/** Chèn dấu gạch khi gõ "250627" hay "25062027", vì bàn phím số của điện thoại không có dấu đó. */
export function typeDay(text: string): string {
  const parts = text.split(/[^\d]+/)
  // Người gõ tự gạch thì để yên cách chia của họ.
  if (parts.length > 1 && !/^\d{2}\/\d{2}\/?\d*$/.test(text)) return text
  const digits = text.replace(/\D/g, '').slice(0, 8)
  return [digits.slice(0, 2), digits.slice(2, 4), digits.slice(4)].filter(Boolean).join('/')
}

/** "25/6/27", "25/06/2027" -> "2027-06-25". Ngày không có thật thì null. */
export function parseDay(text: string): string | null {
  const found = /^(\d{1,2})\D(\d{1,2})\D(\d{2}|\d{4})$/.exec(text.trim())
  if (!found) return null
  const [, day = '', month = '', year = ''] = found
  const iso = `${year.padStart(4, '20')}-${month.padStart(2, '0')}-${day.padStart(2, '0')}`
  const time = Date.parse(iso)
  return !Number.isNaN(time) && new Date(time).toISOString().startsWith(iso) ? iso : null
}

/** Số ngày trên lịch từ hôm nay tới `day`; âm là đã qua. */
export const daysUntil = (day: string, now = Date.now()) =>
  Math.round((Date.parse(day) - Date.parse(TODAY.format(now))) / DAY)

/** Ngày hết hạn là ngày cuối còn dùng được. */
export function timeLeft(day: string, now = Date.now()): string {
  const days = daysUntil(day, now)
  if (days < 0) return `Quá ${-days} ngày`
  if (days === 0) return 'Hết hôm nay'
  if (days <= 60) return `Còn ${days} ngày`
  const months = Math.floor(days / 30)
  return months < 24 ? `Còn ${months} tháng` : `Còn ${Math.floor(days / 365)} năm`
}
