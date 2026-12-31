import { expect, test } from 'vitest'
import { feePercent, findOwed } from './owed-orders'
import { raised } from './raised'

const orders = ['Shopee 1 – 2412ABC', 'Shopee 2 – 2412XYZ', 'Shopee 3 – 2411QQQ'].map((label) => ({
  orderId: label,
  label,
  at: '2026-12-01T00:00:00Z',
  owed: 1,
  late: false,
}))
const found = (text: string) => findOwed(orders, text).map((o) => o.label.slice(-7))

test('tìm một mã, không phân biệt hoa thường', () => {
  expect(found('2412abc')).toEqual(['2412ABC'])
  expect(found('')).toHaveLength(3)
})

test('dán cả cột mã thì ra mọi đơn có mã trong đó', () => {
  expect(found('2412ABC\n2411QQQ\n9999ZZZ')).toEqual(['2412ABC', '2411QQQ'])
})

test('phần sàn giữ lại', () => {
  expect(feePercent(200_000, 175_000)).toBe(12.5)
  expect(feePercent(0, 0)).toBe(0)
})

test('tăng giá thì làm tròn lên hàng nghìn', () => {
  expect(raised(55_000, 20)).toBe(66_000)
  expect(raised(52_500, 25)).toBe(66_000)
  expect(raised(50_000, 0)).toBe(50_000)
})
