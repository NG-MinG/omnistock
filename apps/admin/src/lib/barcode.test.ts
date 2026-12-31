import { expect, test } from 'vitest'
import {
  CODE_128,
  code128Bits,
  codesProblem,
  ean13Bits,
  internalCode,
  isEan13,
  splitCodes,
} from './barcode'

test('nhận đúng mã 13 số theo số kiểm', () => {
  expect(isEan13('4006381333931')).toBe(true)
  expect(isEan13('4006381333932')).toBe(false)
  expect(isEan13('SKU-1')).toBe(false)
})

test('vạch của 4006381333931 khớp bảng mã EAN-13', () => {
  expect(ean13Bits('4006381333931')).toBe(
    '10100011010100111010111101111010001001011001101010100001010000101000010111010010000101100110101',
  )
})

test('mã nội bộ bắt đầu bằng 2, đúng số kiểm, không trùng mã đã có', () => {
  const taken = new Set<string>()
  for (let i = 0; i < 50; i++) {
    const code = internalCode(taken)
    expect(code).toMatch(/^2/)
    expect(isEan13(code)).toBe(true)
    expect(taken.has(code)).toBe(false)
    taken.add(code)
  }
})

test('đọc nhiều mã trong một ô và báo chỗ sai', () => {
  expect(splitCodes(' 893,  SKU-L\n12 ')).toEqual(['893', 'SKU-L', '12'])
  expect(codesProblem(['893', 'SKU-L'])).toBeUndefined()
  expect(codesProblem(['893', '893'])).toBe('Mã bị lặp')
  expect(codesProblem(['12'])).toContain('12')
  expect(codesProblem(['áo-1'])).toContain('áo-1')
})

test('bảng Code 128 đủ 106 ký hiệu, mỗi ký hiệu 11 ô, vạch đen chẵn, không trùng', () => {
  expect(CODE_128).toHaveLength(106)
  expect(new Set(CODE_128).size).toBe(106)
  for (const widths of CODE_128) {
    const [a = 0, b = 0, c = 0, d = 0, e = 0, f = 0] = [...widths].map(Number)
    expect(a + b + c + d + e + f).toBe(11)
    expect((a + c + e) % 2).toBe(0)
  }
  // mở đầu + 5 ký tự + số kiểm, mỗi cái 11 ô, và dấu kết 13 ô
  expect(code128Bits('SKU-1')).toHaveLength(7 * 11 + 13)
})
