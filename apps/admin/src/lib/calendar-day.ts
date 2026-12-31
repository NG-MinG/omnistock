// Lịch làm việc với ngày của máy; chỉ dùng năm, tháng, ngày nên múi giờ của máy không làm lệch.
export const toLocal = (day: string) => new Date(`${day}T00:00:00`)
export const fromLocal = (d: Date) =>
  [d.getFullYear(), d.getMonth() + 1, d.getDate()].map((n) => String(n).padStart(2, '0')).join('-')
