import type { ChannelAccount, OwedOrder } from '@/api/generated/api'
import { searchKey } from '@/lib/format'

const DAY = 86_400_000

export const daysSince = (at: string, now = Date.now()) =>
  Math.max(0, Math.floor((now - Date.parse(at)) / DAY))

export const sumOwed = (rows: Pick<ChannelAccount | OwedOrder, 'owed'>[]) =>
  rows.reduce((sum, r) => sum + r.owed, 0)

/** Dán cả cột mã đơn từ báo cáo đối soát thì lọc ra mọi đơn có mã trong đó. */
export function findOwed(orders: OwedOrder[], typed: string): OwedOrder[] {
  const codes = typed.split(/[\s,;]+/).filter((t) => t.length >= 3 && /\d/.test(t))
  const keys = codes.length > 1 ? codes.map(searchKey) : [searchKey(typed.trim())]
  return orders.filter((o) => {
    const text = searchKey(`${o.label} ${o.code ?? ''}`)
    return keys.some((key) => text.includes(key))
  })
}

/** Phần họ giữ lại, tính theo phần trăm để so với mức phí đã thỏa thuận. */
export const feePercent = (owed: number, received: number) =>
  owed > 0 ? Math.round(((owed - received) / owed) * 1000) / 10 : 0
