import { expect, test } from 'vitest'
import { cleanCode, pointsText } from './points'

test('mã voucher gõ kiểu nào cũng về chữ in hoa không dấu', () => {
  expect(cleanCode('tết 10')).toBe('TET10')
  expect(cleanCode('đông-vui')).toBe('DONGVUI')
  expect(cleanCode('A'.repeat(30))).toHaveLength(20)
})

test('điểm âm vẫn đọc được', () => {
  expect(pointsText(12000)).toBe('12.000 điểm')
  expect(pointsText(-500)).toBe('−500 điểm')
})
