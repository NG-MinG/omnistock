import { expect, test } from 'vitest'
import type { SettingView } from '@/api/generated/api'
import { changed, isWrong, levelOf } from './draft'

const waits = (shop: number | null, own?: number): SettingView => ({
  name: 'WEB_ORDER_WAITS',
  group: 'WEB_ORDER',
  unit: 'MINUTES',
  standard: 30,
  min: 5,
  max: 120,
  shopWide: false,
  shop,
  stores: own === undefined ? [] : [{ storeId: 'a', value: own }],
})

test('cửa hàng theo mức riêng, rồi mức của quán, rồi mặc định', () => {
  expect(levelOf(waits(null), 'a', {})).toBe(30)
  expect(levelOf(waits(45), 'a', {})).toBe(45)
  expect(levelOf(waits(45, 60), 'a', {})).toBe(60)
  expect(levelOf(waits(45, 60), 'b', {})).toBe(45)
  expect(levelOf(waits(45, 60), '', {})).toBe(45)
})

test('gõ lại số cũ thì không còn gì để lưu', () => {
  const s = waits(45, 60)
  const typed = changed({}, s, 'a', 20)
  expect(typed).toEqual({ WEB_ORDER_WAITS: 20 })
  expect(changed(typed, s, 'a', 60)).toEqual({})
})

test('gõ đúng mức chung là thôi đặt riêng', () => {
  expect(changed({}, waits(45, 60), 'a', 45)).toEqual({ WEB_ORDER_WAITS: null })
  expect(changed({}, waits(45), 'a', 45)).toEqual({})
  expect(changed({}, waits(45), '', 30)).toEqual({ WEB_ORDER_WAITS: null })
})

test('ô trống hoặc ngoài giới hạn thì chưa lưu được', () => {
  expect(isWrong(waits(null), '')).toBe(true)
  expect(isWrong(waits(null), 4)).toBe(true)
  expect(isWrong(waits(null), 121)).toBe(true)
  expect(isWrong(waits(null), 5)).toBe(false)
})
