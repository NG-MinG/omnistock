import type { MyTenant } from '@/api/generated/api'
import { searchKey } from '@/lib/format'

/** Hiện chừng này là đủ để nhận ra; nhiều hơn thì gõ thêm nhanh hơn cuộn. */
export const SHOWN = 30

const shortCode = (t: MyTenant) => t.id.slice(0, 4).toUpperCase()

export type FoundShop = MyTenant & {
  /** Chỉ có khi trùng tên với cửa hàng khác, để phân biệt. */
  code?: string
}

/** Tìm theo tên không cần dấu, hoặc theo mã ngắn. Khớp đầu tên đứng trước. */
export function findShops(tenants: MyTenant[], typed: string): FoundShop[] {
  const wanted = searchKey(typed.trim())
  const seen = new Map<string, number>()
  for (const t of tenants) seen.set(t.name, (seen.get(t.name) ?? 0) + 1)
  const starts: FoundShop[] = []
  const rest: FoundShop[] = []
  for (const t of tenants) {
    const name = searchKey(t.name)
    const code = shortCode(t)
    if (!name.includes(wanted) && code.toLowerCase() !== wanted) continue
    const found = (seen.get(t.name) ?? 0) > 1 ? { ...t, code } : t
    ;(name.startsWith(wanted) ? starts : rest).push(found)
  }
  return [...starts, ...rest]
}
