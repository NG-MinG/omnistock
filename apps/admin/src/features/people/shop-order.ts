import type { MyTenant } from '@/api/generated/api'
import type { Option } from '@/components/select-menu'
import { fieldIcon, LINE_OPTIONS, lineName } from './trade-choice'

export const SORTS = [
  { key: 'name', label: 'Tên A–Z' },
  { key: 'name-down', label: 'Tên Z–A' },
  { key: 'recent', label: 'Mở gần đây' },
  { key: 'field', label: 'Theo lĩnh vực' },
] as const
export type Sort = (typeof SORTS)[number]['key']
export const isSort = (v: string): v is Sort => SORTS.some((s) => s.key === v)

export const EVERY = 'all'

/** Đại lý không bán hàng nên đứng riêng; quán cũ chưa chọn ngành thì theo nhóm ngành. */
export const fieldOf = (t: MyTenant): string =>
  t.kind === 'PARTNER' ? 'PARTNER' : (t.line ?? t.trade)
export const fieldName = (t: MyTenant) => (t.kind === 'PARTNER' ? 'Đại lý' : lineName(t))

const ORDER: string[] = [...LINE_OPTIONS.map((l) => l.value), 'FOOD', 'RETAIL', 'BOTH', 'PARTNER']
const byName = (a: MyTenant, b: MyTenant) => a.name.localeCompare(b.name, 'vi')
const byField = (a: MyTenant, b: MyTenant) => ORDER.indexOf(fieldOf(a)) - ORDER.indexOf(fieldOf(b))

/** Chỉ những lĩnh vực đang có quán, kèm số quán. */
export function fieldsOf(tenants: MyTenant[]): Option[] {
  const found = new Map<string, Option & { count: number }>()
  for (const t of [...tenants].sort(byField)) {
    const key = fieldOf(t)
    const known = found.get(key)
    if (known) known.count++
    else found.set(key, { key, label: fieldName(t), icon: fieldIcon(t), count: 1 })
  }
  return [{ key: EVERY, label: 'Mọi lĩnh vực', count: tenants.length }, ...found.values()]
}

export function sortShops(tenants: MyTenant[], sort: Sort, visits: string[]): MyTenant[] {
  const place = new Map(visits.map((id, i) => [id, i]))
  const at = (t: MyTenant) => place.get(t.id) ?? visits.length
  return [...tenants].sort((a, b) => {
    if (sort === 'name-down') return byName(b, a)
    if (sort === 'recent') return at(a) - at(b) || byName(a, b)
    if (sort === 'field') return byField(a, b) || byName(a, b)
    return byName(a, b)
  })
}
