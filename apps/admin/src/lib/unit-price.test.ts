import { expect, test } from 'vitest'
import { unitCostText, unitPrice } from './quantity'

test('giá nói theo kg, lít hoặc đơn vị đếm', () => {
  expect(unitPrice(2_500_000, 10_000, 'g')).toBe('250.000 ₫/kg')
  expect(unitPrice(240_000, 24, 'lon')).toBe('10.000 ₫/lon')
  expect(unitCostText(250_000, 'g')).toBe('250.000 ₫/kg')
  expect(unitCostText(10_000_000, 'lon')).toBe('10.000 ₫/lon')
})
