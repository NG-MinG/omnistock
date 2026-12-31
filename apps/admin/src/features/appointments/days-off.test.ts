import { expect, test } from 'vitest'
import type { WorkerView } from '@/api/generated/api'
import { isOff } from './days-off'

const hoa: WorkerView = {
  id: 'w1',
  name: 'Hoa',
  active: true,
  weeklyOff: [1, 7],
  daysOff: ['2026-12-30'],
}

test('nghỉ theo thứ và theo ngày lẻ', () => {
  expect(isOff(hoa, '2026-12-28')).toBe(true) // thứ Hai
  expect(isOff(hoa, '2027-01-03')).toBe(true) // Chủ nhật
  expect(isOff(hoa, '2026-12-30')).toBe(true)
  expect(isOff(hoa, '2026-12-29')).toBe(false)
})

test('chưa đặt ngày nghỉ thì ngày nào cũng làm', () => {
  expect(isOff({ id: 'w2', name: 'Minh', active: true }, '2026-12-28')).toBe(false)
})
