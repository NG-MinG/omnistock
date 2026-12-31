import { expect, test } from 'vitest'
import type { WebOrderView } from '@/api/generated/api'
import { carriedBy, stageOf } from './stage'

const order = (over: Partial<WebOrderView>): WebOrderView => ({
  id: 'o',
  state: 'WAITING',
  delivery: true,
  phone: '0912345678',
  lines: [],
  deliveryFee: 0,
  total: 0,
  placedAt: '',
  expiresAt: '',
  ...over,
})

test('chặng theo việc cửa hàng phải làm tiếp', () => {
  expect(stageOf(order({}))).toBe('NEW')
  expect(stageOf(order({ state: 'PREPARING', cooking: 2 }))).toBe('MAKING')
  expect(stageOf(order({ state: 'PREPARING', cooking: 0 }))).toBe('READY')
  expect(stageOf(order({ state: 'RETURNED', cooking: 0 }))).toBe('READY')
  expect(stageOf(order({ state: 'DELIVERED' }))).toBe('OWED')
  expect(stageOf(order({ state: 'EXPIRED' }))).toBe('ENDED')
})

test('tiền tài xế giữ: chỉ đơn đã giao, theo số còn phải thu của đơn', () => {
  const held = carriedBy([
    order({ id: 'a', state: 'DELIVERED', driverId: 'x', driverName: 'Hùng', due: 50_000 }),
    order({ id: 'b', state: 'DELIVERED', driverId: 'y', driverName: 'Mai', due: 90_000 }),
    order({ id: 'c', state: 'DELIVERED', driverId: 'x', driverName: 'Hùng', due: 60_000 }),
    order({ id: 'd', state: 'DELIVERING', driverId: 'x', driverName: 'Hùng', due: 70_000 }),
  ])
  expect(held.map((h) => [h.name, h.orders.length, h.amount])).toEqual([
    ['Hùng', 2, 110_000],
    ['Mai', 1, 90_000],
  ])
})
