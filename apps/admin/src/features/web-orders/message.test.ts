import { expect, test } from 'vitest'
import type { WebOrderView } from '@/api/generated/api'
import { orderMessage } from './message'

const order = (over: Partial<WebOrderView> = {}): WebOrderView => ({
  id: 'w1',
  channel: 'FACEBOOK',
  typed: true,
  state: 'PREPARING',
  delivery: true,
  guestName: 'Chị Lan',
  phone: '0901234567',
  address: '12 Lê Lợi',
  lines: [
    { name: 'Áo thun', options: ['Đen', 'XL'], quantity: 2, amount: 378_000 },
    {
      name: 'Ba chỉ',
      options: [],
      quantity: 1,
      measured: 1_200,
      measure: 'KILOGRAM',
      amount: 180_000,
      note: 'Thái mỏng',
    },
  ],
  deliveryFee: 25_000,
  total: 583_000,
  due: 583_000,
  placedAt: '2026-12-31T03:00:00Z',
  expiresAt: '2026-12-31T04:00:00Z',
  ...over,
})
const said = (o: WebOrderView) => orderMessage(o, 'Shop Mây').replaceAll('\u00a0', ' ')

test('nêu đủ hàng, phí, tổng, nơi giao; không có số điện thoại', () => {
  expect(said(order())).toBe(
    [
      'Shop Mây đã nhận đơn và đang chuẩn bị.',
      '',
      '2 × Áo thun (Đen, XL): 378.000 ₫',
      'Ba chỉ, 1,2 kg (Thái mỏng): 180.000 ₫',
      'Phí giao: 25.000 ₫',
      'Tổng cộng: 583.000 ₫',
      '',
      'Giao tới: 12 Lê Lợi',
    ].join('\n'),
  )
})

test('đang giao thì có mã vận đơn, đến lấy thì không có phí giao', () => {
  expect(
    said(order({ state: 'DELIVERING', courier: 'Giao Nhanh', courierCode: 'GN-1' })),
  ).toContain('Đơn vị giao: Giao Nhanh, mã vận đơn GN-1')
  const pickup = said(order({ delivery: false, address: null, deliveryFee: 0 }))
  expect(pickup).toContain('Bạn đến lấy tại cửa hàng.')
  expect(pickup).not.toContain('Phí giao')
})

test('đã bớt hàng thì chỉ nói số phải trả, không ghi tổng cũ', () => {
  const text = said(order({ due: 403_000 }))
  expect(text).toContain('số tiền cần trả: 403.000 ₫')
  expect(text).not.toContain('583.000')
})

test('đơn đã khép lại thì không nhắc tiền', () => {
  for (const state of ['DONE', 'REJECTED', 'CANCELLED', 'EXPIRED', 'DELIVERED'] as const) {
    expect(said(order({ state }))).not.toMatch(/₫|Lê Lợi/)
  }
})
