import { describe, expect, it } from 'vitest'
import { feeAt, feesOf, tierForms, wrongTiers } from './tiers'

const fees = [
  { km: 3, fee: 15_000 },
  { km: 5, fee: 25_000 },
]

describe('bậc phí theo km', () => {
  it('đúng số km thì thuộc bậc đó, quá một mét thì sang bậc sau', () => {
    expect(feeAt(fees, 3000)).toBe(15_000)
    expect(feeAt(fees, 3001)).toBe(25_000)
    expect(feeAt(fees, 5001)).toBeUndefined()
  })
  it('đọc vào rồi lưu ra vẫn như cũ', () => {
    expect(feesOf(tierForms(fees))).toEqual(fees)
    expect(wrongTiers(tierForms(fees))).toBeUndefined()
  })
  it('chỉ ra chỗ nhập sai', () => {
    const tier = (km: string, fee: number | null) => ({ id: km, km, fee })
    expect(wrongTiers([])).toMatch(/ít nhất một bậc/)
    expect(wrongTiers([tier('3', null)])).toMatch(/đủ số km/)
    expect(wrongTiers([tier('51', 0)])).toMatch(/1 tới 50/)
    expect(wrongTiers([tier('3', 0), tier('3', 0)])).toMatch(/xa hơn/)
    expect(wrongTiers([tier('3', 1_000_001)])).toMatch(/tối đa/)
  })
})
