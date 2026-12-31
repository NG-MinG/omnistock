import { afterEach, expect, it } from 'vitest'
import type { MyTenant } from '@/api/generated/api'
import { OFFER_VIEWS } from '@/features/offers/offers-page'
import { PROGRAM_PARTS } from '@/features/offers/program-editor'
import { searchKey } from '@/lib/format'
import { speakAs } from '@/lib/wording'
import { pagesOf } from './pages'
import { PLACES } from './places'
import { placesFor } from './setting-map'

const who = (over: Partial<MyTenant> = {}) =>
  ({
    role: 'OWNER',
    roles: ['OWNER'],
    denied: [],
    trade: 'FOOD',
    kind: 'SHOP',
    ...over,
  }) as unknown as MyTenant
const find = (tenant: MyTenant, text: string, hidden: string[] = []) =>
  placesFor(
    tenant,
    pagesOf(tenant).filter((p) => !('feature' in p) || !hidden.includes(p.feature)),
  )
    .filter((p) => p.text.includes(searchKey(text)))
    .map((p) => p.key)

afterEach(() => speakAs('FOOD'))

it('có dấu, không dấu, từ hay gọi đều ra cùng một dòng', () => {
  for (const text of ['Phí giao', 'phi giao', 'ship']) expect(find(who(), text)).toContain('fees')
  for (const text of ['Mẫu in', 'mau in', 'bill']) expect(find(who(), text)).toContain('templates')
})

it('thiếu việc đó hoặc tắt phần đó thì không thấy dòng', () => {
  const manager = who({ role: 'MANAGER', roles: ['MANAGER'], denied: [] })
  expect(find(manager, 'mẫu in')).toContain('templates')
  expect(find({ ...manager, denied: ['PRINT_SETUP'] } as MyTenant, 'mẫu in')).toEqual([])
  expect(find(who(), 'phí giao', ['SHOW_WEB_ORDERS'])).toEqual([])
  // Ngành hàng, logo chỉ chủ quán đổi được.
  expect(find(manager, 'logo')).toEqual([])
})

it('bán lẻ không thấy bàn, bếp và không còn chữ món, quán', () => {
  speakAs('RETAIL')
  const tenant = who({ trade: 'RETAIL' })
  const labels = placesFor(tenant, pagesOf(tenant)).map((p) => p.label.toLowerCase())
  expect(labels.length).toBeGreaterThan(15)
  for (const label of labels) expect(label).not.toMatch(/(?<!\p{L})(bàn|món|quán|bếp)(?!\p{L})/u)
})

it('mọi tab của Ưu đãi, mọi phần công thức và Mẫu in đều có trong danh mục', () => {
  const offers = PLACES.filter((p) => p.to.endsWith('/offers'))
  const views = offers.map((p) => p.search.view ?? 'voucher')
  expect(new Set(views)).toEqual(new Set(OFFER_VIEWS))
  expect(offers.flatMap((p) => p.search.part ?? [])).toEqual([...PROGRAM_PARTS])
  expect(PLACES.some((p) => p.to.endsWith('/prints') && p.search.view === 'templates')).toBe(true)
  expect(new Set(PLACES.map((p) => p.key)).size).toBe(PLACES.length)
})
