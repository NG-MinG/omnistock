import { expect, it } from 'vitest'
import type { Preview, PreviewListing } from '@/api/generated/api'
import { listingsOf, placedOf, planOf, requestOf } from './import-plan'
import type { FileOrder } from './market-file'

const order = (code: string, over: Partial<FileOrder> = {}): FileOrder => ({
  code,
  state: 'SOLD',
  status: 'Hoàn thành',
  orderedAt: '2026-12-01T03:00:00.000Z',
  voucher: 0,
  lines: [{ listing: { sku: 'A', variant: 'Đỏ' }, quantity: 1, amount: 100_000 }],
  problem: undefined,
  ...over,
})
const goods = (over: Partial<PreviewListing> = {}): PreviewListing => ({
  code: 'sku:A',
  label: 'Áo',
  itemId: 'i1',
  itemName: 'Áo',
  pieces: 1,
  listPrice: 100_000,
  ...over,
})
function plan(orders: FileOrder[], listing = goods(), known: Preview['orders'] = []) {
  const asked = listingsOf(orders)
  const preview = { orders: known, listings: asked.map(() => listing), lowPercent: 30 }
  return {
    ...planOf({ orders, stray: [], absent: [], picked: [] }, preview, asked),
    preview,
    asked,
  }
}
const fates = (orders: FileOrder[], listing?: PreviewListing, known?: Preview['orders']) =>
  plan(orders, listing, known).orders.map((o) => o.fate)

it('mỗi đơn có đúng một chỗ, kèm lý do nếu không ghi', () => {
  const seen = (code: string, returned = false) => ({
    code,
    old: false,
    existing: { orderId: 'o', label: 'Shopee 1', returned },
  })
  const { orders } = plan(
    [
      order('MOI'),
      order('DA-GHI'),
      order('HUY', { state: 'CANCELLED' }),
      order('HUY-DA-GHI', { state: 'CANCELLED' }),
      order('TRA-XONG', { state: 'RETURNED' }),
      order('TRA', { state: 'RETURNED' }),
      order('CHO', { state: 'WAITING' }),
      order('LA', { state: 'UNKNOWN', status: 'Lạ' }),
      order('HONG', { problem: 'Hỏng' }),
      order('KHONG-DONG', { voucher: 100_000 }),
    ],
    goods(),
    [seen('DA-GHI'), seen('HUY-DA-GHI'), seen('TRA-XONG', true)],
  )
  expect(orders.map((o) => o.fate)).toEqual([
    'READY',
    'SKIP',
    'SKIP',
    'RETURN',
    'SKIP',
    'REVIEW',
    'SKIP',
    'REVIEW',
    'REVIEW',
    'REVIEW',
  ])
  expect(orders.filter((o) => o.fate !== 'READY').every((o) => o.why)).toBe(true)
})

it('chưa ghép thì chờ ghép, hàng tắt ở kênh thì phải xem', () => {
  expect(fates([order('A1')], goods({ itemId: null, listPrice: null }))).toEqual(['MATCH'])
  expect(fates([order('A1')], goods({ listPrice: null, problem: 'Áo đang tắt' }))).toEqual([
    'REVIEW',
  ])
})

it('thấp hơn giá kênh đúng 30% thì tô, 29% thì không; voucher không che được', () => {
  const low = (amount: number, voucher = 0, listing = goods()) =>
    plan(
      [order('A1', { voucher, lines: [{ listing: { sku: 'A' }, quantity: 1, amount }] })],
      listing,
    ).orders[0]?.low
  expect([low(70_000), low(71_000), low(80_000, 10_000), low(80_000, 9_000)]).toEqual([
    30,
    undefined,
    30,
    undefined,
  ])
  expect(low(210_000, 0, goods({ pieces: 3 }))).toBe(30)
})

it('một mã dùng cho nhiều phân loại thì báo ra', () => {
  const line = (variant: string) => ({ listing: { sku: 'A', variant }, quantity: 1, amount: 1000 })
  const { shelves } = plan([order('A1', { lines: [line('Đỏ'), line('Xanh')] }), order('A2')])
  expect(shelves).toMatchObject([{ code: 'sku:A', orders: 2, variants: 2 }])
})

it('chỉ hỏi máy chủ đơn có mã, có ngày; gửi kèm ghép và giá đang hiện', () => {
  expect(
    placedOf([order('A-1'), order('B-1', { orderedAt: undefined }), order('5,7E+17')]),
  ).toHaveLength(1)
  const { orders, preview, asked } = plan([order('A1')], goods({ pieces: 2 }))
  const [ready] = orders
  if (!ready) throw new Error('thiếu đơn')
  expect(requestOf(ready, 'x', preview, asked)).toMatchObject({
    id: 'x',
    code: 'A1',
    lines: [{ itemId: 'i1', pieces: 2, listPrice: 100_000, amount: 100_000 }],
  })
})

it('đơn đã ghi mà trạng thái mới là chữ lạ thì phải xem, không giấu ở Bỏ qua', () => {
  const known = [
    { code: 'A1', old: false, existing: { orderId: 'o', label: 'Shopee 1', returned: false } },
    { code: 'A2', old: false, existing: { orderId: 'p', label: 'Shopee 2', returned: true } },
  ]
  const strange = (code: string) => order(code, { state: 'UNKNOWN', status: 'Lạ' })
  const { orders, shelves } = plan([strange('A1'), strange('A2')], goods(), known)
  expect(orders.map((o) => o.fate)).toEqual(['REVIEW', 'SKIP'])
  expect(orders[0]?.why).toMatch(/Đã ghi.*Lạ/)
  expect(orders[0]?.existing?.orderId).toBe('o')
  expect(shelves).toEqual([])
})
