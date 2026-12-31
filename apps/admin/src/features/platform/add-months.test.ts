import { expect, test } from 'vitest'
import { addMonths } from './add-months'

test('cộng tháng giữ ngày, tháng ngắn thì lấy ngày cuối', () => {
  expect(addMonths('2026-12-24', 1)).toBe('2027-01-24')
  expect(addMonths('2026-12-24', 12)).toBe('2027-12-24')
  expect(addMonths('2027-01-31', 1)).toBe('2027-02-28')
  expect(addMonths('2028-02-29', 12)).toBe('2029-02-28')
})
