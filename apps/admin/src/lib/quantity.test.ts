import { describe, expect, it } from 'vitest'
import { formatQuantity, nudge, packed, parseQuantity, signed } from './quantity'

describe('số lượng kho', () => {
  it('đọc cách người Việt gõ số', () => {
    expect(parseQuantity('1,5', 1000)).toBe(1500)
    expect(parseQuantity('1.5', 1000)).toBe(1500)
    expect(parseQuantity('1.500', 1)).toBe(1500)
    expect(parseQuantity('1.234.567', 1)).toBe(1_234_567)
    expect(parseQuantity('0,1', 1000)).toBe(100)
    expect(parseQuantity(' 0 ', 1)).toBe(0)
    expect(parseQuantity('0.500', 1000)).toBe(500)
    expect(parseQuantity('0.25', 1000)).toBe(250)
  })

  it('từ chối thứ không ra số nguyên hoặc quá lớn', () => {
    for (const text of ['', '1,5', '-1', 'ba', '1,2,3']) expect(parseQuantity(text, 1)).toBeNull()
    expect(parseQuantity('0,0001', 1000)).toBeNull()
    expect(parseQuantity('1000001', 1000)).toBeNull()
  })

  it('đổi ra kg, lít khi số lớn', () => {
    expect(formatQuantity(1500, 'g')).toBe('1,5 kg')
    expect(formatQuantity(999, 'ml')).toBe('999 ml')
    expect(formatQuantity(2400, 'lon')).toBe('2.400 lon')
    expect(signed(-1500, 'g')).toBe('−1,5 kg')
    expect(signed(0, 'lon')).toBe('0 lon')
  })

  it('chia ra hộp, vỉ, viên', () => {
    const packs = [
      { unit: 'hộp', size: 100 },
      { unit: 'vỉ', size: 10 },
    ]
    expect(packed(234, 'viên', packs)).toBe('2 hộp 3 vỉ 4 viên')
    expect(packed(200, 'viên', packs)).toBe('2 hộp')
    expect(packed(150_004, 'viên', packs)).toBe('1.500 hộp 4 viên')
    for (const few of [9, 0, -234]) expect(packed(few, 'viên', packs)).toBeNull()
    expect(packed(234, 'viên', [])).toBeNull()
  })

  it('nút tăng giảm giữ phần lẻ, không vượt mức', () => {
    expect(nudge('', 1, 0, 100)).toBe('1')
    expect(nudge('12,5', 1, 0, 100)).toBe('13,5')
    expect(nudge('5.000', 1, 0, 1_000_000)).toBe('5001')
    expect(nudge('99,5', 1, 0, 100)).toBe('100')
    expect(nudge('0', -1, 0, 100)).toBeNull()
    expect(nudge('ba', 1, 0, 100)).toBeNull()
  })
})
