import { expect, test } from 'vitest'
import { hoursLabel } from './hours'

test('giờ bán viết gọn như biển treo ở quán', () => {
  const label = (days: number[]) => hoursLabel({ from: '06:00', to: '10:00', days })
  expect(label([1, 2, 3, 4, 5, 6, 7])).toBe('06:00–10:00')
  expect(label([1, 2, 3, 4, 5])).toBe('06:00–10:00 T2–T6')
  expect(label([6, 7])).toBe('06:00–10:00 T7, CN')
  expect(label([1, 3, 4])).toBe('06:00–10:00 T2, T4, T5')
})
