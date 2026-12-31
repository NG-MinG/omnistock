import { expect, test } from 'vitest'
import type { Buffet, StoreMenu } from '@/api/generated/api'
import { isTaking, minutesLeft, phaseOf, ticketsShort } from './buffet'
import { menuOn } from './source'

const buffet = (now: string, part: Partial<Buffet> = {}): Buffet => ({
  planId: 'p',
  plan: 'Buffet 299',
  tickets: 4,
  categoryIds: ['meat'],
  startedAt: '2026-12-29T11:00:00Z',
  soonAt: '2026-12-29T12:45:00Z',
  lastOrderAt: '2026-12-29T12:40:00Z',
  endsAt: '2026-12-29T13:00:00Z',
  extendedMinutes: 0,
  now,
  ...part,
})
const dish = (id: string, price: number) => ({
  id,
  name: id,
  price,
  usualPrice: price,
  sharedPrice: price,
  hasStorePrice: false,
  soldOut: false,
  optionGroupIds: [],
  channelPrices: [],
  notSoldOn: [],
  lacksOptionsOn: [],
  parts: [],
  goods: null,
})
const shelf = (id: string, over: object = {}) => ({
  id,
  name: id,
  serving: true,
  ticketOnly: false,
  tickets: false,
  items: [dish(`${id}-1`, 50_000)],
  ...over,
})
const menu = {
  categories: [
    shelf('meat', { ticketOnly: true }),
    shelf('premium', { ticketOnly: true }),
    shelf('drinks'),
    shelf('p', { tickets: true }),
  ],
  optionGroups: [],
  products: [],
  buffets: [],
} as unknown as StoreMenu

const priced = (m: StoreMenu) =>
  Object.fromEntries(
    m.categories.map((c) => [c.id, c.items[0]?.soldOut ? 'hết' : c.items[0]?.price]),
  )

test('bàn không vé, ở Quầy, đơn mang đi: không thấy vé và món chỉ bán kèm vé', () => {
  expect(priced(menuOn(menu, 'DIRECT'))).toEqual({ drinks: 50_000 })
  expect(priced(menuOn(menu, 'DIRECT', null))).toEqual({ drinks: 50_000 })
})

test('bàn có vé: món trong vé 0 đồng, món của vé khác vẫn ẩn', () => {
  expect(priced(menuOn(menu, 'DIRECT', buffet('2026-12-29T11:10:00Z')))).toEqual({
    meat: 0,
    drinks: 50_000,
  })
})

test('đúng lúc ngừng nhận: khóa món theo vé, món ngoài vé vẫn gọi được', () => {
  const now = '2026-12-29T12:40:00Z'
  expect(isTaking(buffet(now))).toBe(false)
  expect(priced(menuOn(menu, 'DIRECT', buffet(now)))).toEqual({ meat: 'hết', drinks: 50_000 })
})

test('nhãn và số phút theo giờ máy chủ', () => {
  expect(phaseOf(buffet('2026-12-29T12:44:59Z'))).toBe('RUNNING')
  expect(phaseOf(buffet('2026-12-29T12:45:00Z'))).toBe('SOON')
  expect(minutesLeft(buffet('2026-12-29T12:45:30Z'))).toBe(15)
  expect(phaseOf(buffet('2026-12-29T13:00:00Z'))).toBe('OVER')
  expect(minutesLeft(buffet('2026-12-29T14:00:00Z'))).toBe(0)
  const open = buffet('2027-01-01T00:00:00Z', { soonAt: null, lastOrderAt: null, endsAt: null })
  expect([phaseOf(open), minutesLeft(open), isTaking(open)]).toEqual(['RUNNING', null, true])
})

test('thiếu vé khi số khách nhiều hơn số vé', () => {
  expect(ticketsShort(6, buffet('2026-12-29T11:10:00Z'))).toBe(2)
  expect(ticketsShort(4, buffet('2026-12-29T11:10:00Z'))).toBe(0)
  expect(ticketsShort(null, buffet('2026-12-29T11:10:00Z'))).toBe(0)
  expect(ticketsShort(6, null)).toBe(0)
})
