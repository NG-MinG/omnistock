import { lineAmount } from '@omnistock/shared/cart'
import { expect, test } from 'vitest'
import type { Buffet, GuestMenu } from '@/api/generated/api'
import { orderAgain } from './again'
import { menuAt, minutesLeft } from './table-menu'
import { repriced } from './use-basket'

const dish = (id: string, price: number) => ({
  id,
  name: id,
  price,
  usualPrice: price + 5_000,
  soldOut: false,
  optionGroupIds: [],
  goods: false,
  parts: [],
})
const group = (id: string, ticketOnly: boolean, price: number) => ({
  id,
  name: id,
  serving: true,
  ticketOnly,
  items: [dish(`${id}-1`, price)],
})
const menu: GuestMenu = {
  tenantId: 'q',
  categories: [group('thịt', true, 90_000), group('bia', false, 20_000)],
  optionGroups: [],
  buffets: [],
}
const buffet = (now: string): Buffet => ({
  planId: 'p',
  plan: 'Buffet 299',
  tickets: 4,
  categoryIds: ['thịt'],
  startedAt: '2026-12-29T11:00:00Z',
  lastOrderAt: '2026-12-29T12:40:00Z',
  endsAt: '2026-12-29T13:00:00Z',
  extendedMinutes: 0,
  now,
})

test('bàn chưa có vé: món chỉ bán kèm vé xem được, giữ giá, không gọi được', () => {
  const [meat, beer] = menuAt(menu, null).categories
  expect(meat).toMatchObject({ locked: 'Chỉ bán kèm vé', serving: false })
  expect(beer?.locked).toBeUndefined()
  expect(orderAgain(menuAt(menu, null), { name: 'thịt-1', options: [] })).toBeNull()
})

test('bàn có vé: giỏ đang có giá lẻ về 0 đồng, tùy chọn có giá vẫn tính', () => {
  const extra = { id: 'o', name: 'Thêm phô mai', price: 15_000, soldOut: false }
  const cart = [
    { key: 'a', item: dish('thịt-1', 90_000), options: [extra], quantity: 2, note: '' },
    { key: 'b', item: dish('bia-1', 20_000), options: [], quantity: 2, note: '' },
  ]
  const priced = repriced(cart, menuAt(menu, buffet('2026-12-29T11:30:00Z')))
  expect(priced.map(lineAmount)).toEqual([30_000, 40_000])
})

test('quá giờ nhận món: món theo vé khóa, món ngoài vé vẫn gọi được', () => {
  const late = menuAt(menu, buffet('2026-12-29T12:40:00Z'))
  expect(late.categories.map((c) => c.locked)).toEqual(['Hết giờ gọi theo vé', undefined])
  expect(minutesLeft(buffet('2026-12-29T12:40:00Z'))).toBe(20)
})
