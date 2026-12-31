import { expect, test } from 'vitest'
import { changeFrom, hourNow } from './compare'

const at = (hour: number, sales: number) => ({ hour, sales, orders: 1 })

test('so cả ngày khi ngày đã qua', () => {
  expect(changeFrom([at(11, 100), at(12, 100)], [at(11, 250)])).toBe(25)
})

test('đang trong ngày thì chỉ so các giờ đã qua hẳn', () => {
  const lastWeek = [at(11, 100), at(12, 900)]
  expect(changeFrom(lastWeek, [at(11, 80), at(12, 10)], 12)).toBe(-20)
})

test('1 giờ sáng thuộc cuối ngày hôm trước', () => {
  expect(changeFrom([at(23, 100), at(1, 500)], [at(23, 100)], 0)).toBe(0)
})

test('tuần trước không bán thì không so', () => {
  expect(changeFrom([], [at(11, 100)])).toBeNull()
  expect(changeFrom([at(12, 100)], [at(11, 100)], 12)).toBeNull()
})

test('giờ hiện tại tính theo Việt Nam', () => {
  expect(hourNow(Date.parse('2026-12-23T18:30:00Z'))).toBe(1)
})
