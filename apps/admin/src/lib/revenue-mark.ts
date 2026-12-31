import type { RevenueYear } from '@/api/generated/api'

/** Làm tròn xuống: chưa tới mức thì không được ghi 100%. */
export const percentOf = (counted: number, mark: number) => Math.floor((counted / mark) * 100)

export function markNotice({ state, counted, mark, year }: RevenueYear) {
  if (mark == null) return null
  if (state === 'REACHED') return `Doanh thu năm ${year} đã tới mức cần nhắc.`
  if (state === 'NEAR')
    return `Doanh thu năm ${year} đã được ${percentOf(counted, mark)}% mức cần nhắc.`
  return null
}
