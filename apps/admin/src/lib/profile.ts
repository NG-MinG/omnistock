import { z } from 'zod'
import { businessDay, formatDay } from './format'

/** Các mục hồ sơ dùng ở nhiều phiếu. Máy chủ kiểm lại y như vậy. */
export const line = (max = 200) => z.string().trim().max(max, `Tối đa ${max} ký tự`)
export const phoneText = z
  .string()
  .trim()
  .regex(/^(?:[+(]?\d(?:[ .()-]{0,2}\d){7,14})?$/, 'Số điện thoại có 8 tới 15 chữ số')
export const emailText = z.union([z.literal(''), z.email('Email chưa đúng')])
export const taxCodeText = z
  .string()
  .trim()
  .regex(/^(\d{10}(-\d{3})?|\d{12})?$/, 'Mã số thuế gồm 10 số, 10 số-3 số, hoặc 12 số')

/** `28/02/1990` thành `1990-02-28`; không phải một ngày có thật thì `null`. */
export function parseDay(typed: string): string | null {
  const [, day = '', month = '', year = ''] =
    typed.trim().match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/) ?? []
  const iso = `${year}-${month.padStart(2, '0')}-${day.padStart(2, '0')}`
  const at = new Date(`${iso}T00:00:00Z`)
  return !Number.isNaN(at.getTime()) && at.toISOString().startsWith(iso) ? iso : null
}
export const dayText = z
  .string()
  .refine((typed) => !typed.trim() || !!parseDay(typed), 'Viết ngày/tháng/năm, ví dụ 28/02/1990')
export const birthdayText = dayText.refine((typed) => {
  const day = parseDay(typed)
  return !day || (day >= '1900-01-01' && day < businessDay())
}, 'Ngày sinh chưa đúng')
export const showDay = (iso: string | null | undefined) => (iso ? formatDay(iso) : '')

/** Ô trống gửi lên là không có. */
export const orNull = (typed: string) => typed.trim() || null

/** Dán được thẳng vào phần mềm hóa đơn. */
export const billingText = (of: {
  companyName?: string | null
  taxCode?: string | null
  billingAddress?: string | null
  email?: string | null
}) =>
  [
    of.companyName,
    of.taxCode && `MST: ${of.taxCode}`,
    of.billingAddress && `Địa chỉ: ${of.billingAddress}`,
    of.email && `Email: ${of.email}`,
  ]
    .filter(Boolean)
    .join('\n')
