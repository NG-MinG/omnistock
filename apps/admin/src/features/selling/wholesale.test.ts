import type { CartLine } from '@omnistock/shared/cart'
import { expect, test } from 'vitest'
import type { PriceGroupView, StoreMenu } from '@/api/generated/api'
import { repriced } from './wholesale'

const tiers = [
  { from: 10, price: 9000 },
  { from: 50, price: 8000 },
]
const item = (id: string, price: number, more = {}) => ({
  id,
  name: id,
  price,
  usualPrice: price,
  goods: { unit: 'cái', barcodes: [], tiers },
  ...more,
})
const menu = (...items: object[]) => ({ categories: [{ items }] }) as unknown as StoreMenu
const line = (id: string, quantity: number) =>
  ({
    key: id,
    item: { id, name: id, price: 1, optionGroupIds: [] },
    options: [],
    quantity,
    note: '',
  }) as CartLine
const prices = (cart: CartLine[]) => cart.map((l) => l.item.price)

test('đủ số lượng thì ra giá sỉ, bớt đi thì về giá lẻ', () => {
  const shelf = menu(item('nuoc', 10_000))
  expect(prices(repriced([line('nuoc', 9)], shelf, 'DIRECT'))).toEqual([10_000])
  expect(repriced([line('nuoc', 10)], shelf, 'DIRECT')[0]).toMatchObject({
    wholesale: true,
    item: { price: 9000 },
  })
  expect(prices(repriced([line('nuoc', 50)], shelf, 'ZALO'))).toEqual([8000])
})

test('các cỡ của một sản phẩm cộng số lượng với nhau', () => {
  const shelf = menu(
    item('ao-m', 10_000, { productId: 'ao' }),
    item('ao-l', 12_000, { productId: 'ao' }),
    item('mu', 10_000),
  )
  const cart = repriced([line('ao-m', 6), line('ao-l', 4), line('mu', 4)], shelf, 'DIRECT')
  expect(prices(cart)).toEqual([9000, 9000, 10_000])
})

test('trên sàn không có giá sỉ, và giá đang giảm rẻ hơn thì giữ', () => {
  expect(prices(repriced([line('a', 50)], menu(item('a', 10_000)), 'SHOPEE'))).toEqual([10_000])
  const sale = repriced([line('a', 50)], menu(item('a', 7000)), 'DIRECT')
  expect(sale[0]).toMatchObject({ wholesale: false, item: { price: 7000 } })
})

test('giá nhóm khách: rẻ nhất thắng, không cộng dồn, không áp trên sàn', () => {
  const group = {
    id: 'g',
    name: 'Thợ',
    percent: 10,
    prices: [{ itemId: 'kem', price: 38_000 }],
    active: true,
  } as PriceGroupView
  const shelf = menu(
    item('xa-phong', 45_555),
    item('kem', 45_500),
    item('giam', 36_000, { usualPrice: 45_500 }),
    item('si', 9_900),
  )
  const cart = [line('xa-phong', 1), line('kem', 1), line('giam', 1), line('si', 10)]
  const shown = repriced(cart, shelf, 'DIRECT', group)
  // 'si': giá nhóm 8.910 rẻ hơn mức sỉ 9.000.
  expect(prices(shown)).toEqual([40_999, 38_000, 36_000, 8910])
  expect(shown.map((l) => l.group)).toEqual(['Thợ', 'Thợ', undefined, 'Thợ'])
  expect(repriced(cart, shelf, 'SHOPEE', group).some((l) => l.group)).toBe(false)
  // Bỏ khách ra thì hết giá nhóm.
  expect(repriced(shown, shelf, 'DIRECT').some((l) => l.group)).toBe(false)
})
