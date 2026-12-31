import { addToCart, lineAmount, toRound } from '@omnistock/shared/cart'
import { expect, test } from 'vitest'
import { findScanned, measuredText, parseMeasured, readScaleLabel } from './measure'

const beef = { id: 'b', name: 'Thịt bò', price: 185_000, optionGroupIds: [] }
const weighed = (price: number, measured: number) =>
  lineAmount({ item: { ...beef, price }, options: [], quantity: 1, measured, note: '' })

test('tiền một lần cân khớp máy chủ, nửa đồng thì lên', () => {
  expect(weighed(185_000, 1250)).toBe(231_250)
  expect(weighed(33_333, 15)).toBe(500)
  expect(weighed(100, 5)).toBe(1)
  expect(weighed(1_000_000_000, 1_000_000)).toBe(1_000_000_000_000)
})

test('hai lần cân cùng món là hai dòng', () => {
  const line = { item: beef, options: [], quantity: 1, measured: 500, note: '' }
  const cart = addToCart(addToCart([], line), line)
  expect(cart).toHaveLength(2)
  expect(toRound(cart)[0]).toEqual({ itemId: 'b', optionIds: [], quantity: 1, measured: 500 })
})

test('chấm hay phẩy đều là phần lẻ', () => {
  expect(parseMeasured('1,25')).toBe(1250)
  expect(parseMeasured('1.250')).toBe(1250)
  expect(parseMeasured('0,005')).toBe(5)
  for (const wrong of ['', '0', '1,2345', '1001', '-1', 'abc']) {
    expect(parseMeasured(wrong)).toBeNull()
  }
  expect(measuredText(1250, 'KILOGRAM')).toBe('1,25 kg')
  expect(measuredText(350, 'METER')).toBe('0,35 m')
})

test('tem cân đọc ra hàng và số gam, sai số kiểm tra thì không nhận', () => {
  expect(readScaleLabel('2000017012506')).toEqual({ code: '2000017', grams: 1250 })
  expect(readScaleLabel('2000017012505')).toBeNull()
  const items = [
    { measure: 'KILOGRAM' as const, goods: { barcodes: ['2000017'] } },
    { goods: { barcodes: ['2000017012506'] } },
  ]
  expect(findScanned(items.slice(0, 1), '2000017012506')).toEqual({
    item: items[0],
    measured: 1250,
  })
  // Mã nội bộ khai nguyên 13 số thì là chính hàng đó.
  expect(findScanned(items, '2000017012506')).toEqual({ item: items[1] })
})
