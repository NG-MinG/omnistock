import { describe, expect, test } from 'vitest'
import type { ProgramView } from '@/api/generated/api'
import {
  check,
  type Draft,
  draftOf,
  exampleText,
  highestText,
  newBoost,
  newTier,
  percentText,
  permilleOf,
  reasonText,
  requestOf,
} from './formula'

const plain = (text: string) => text.replace(/\u00a0/g, ' ')
const TODAY = '2026-12-29'
const program: ProgramView = {
  enabled: true,
  months: 12,
  windowDays: 90,
  tiers: [
    { name: 'Thành viên', minSpent: 0, permille: 10 },
    { name: 'Bạc', minSpent: 3_000_000, permille: 15 },
  ],
  rates: [{ itemId: 'm1', categoryId: null, name: 'Thuốc lá', permille: 0 }],
  boosts: [
    {
      state: 'RUNNING',
      boost: {
        name: 'Tết',
        tenths: 20,
        startsOn: '2026-12-20',
        endsOn: '2027-01-20',
        from: '22:00',
        to: '02:00',
        days: [2],
        storeIds: ['s1'],
      },
    },
  ],
  limits: { minBill: 50_000, maxPoints: null, minUse: 1000, maxUsePercent: 50 },
  outstanding: 0,
  members: 0,
  version: 7,
}
const with_ = (over: Partial<Draft>): Draft => ({ ...draftOf(program), ...over })

test('phần trăm có một số lẻ, gõ phẩy hay chấm đều được', () => {
  expect(['1,5', '1.5', '3', '0', '20'].map(permilleOf)).toEqual([15, 15, 30, 0, 200])
  expect(['', '1,55', 'a', '1,', '-1'].map(permilleOf)).toEqual([null, null, null, null, null])
  expect([5, 15, 30].map(percentText)).toEqual(['0,5%', '1,5%', '3%'])
  expect(plain(exampleText(15))).toBe('Mua 100.000 ₫ được 1.500 điểm')
  expect(exampleText(0)).toBe('Không tích điểm')
})

test('không sửa gì thì gửi lại đúng bộ luật đang có', () => {
  expect(requestOf(draftOf(program), program.version)).toEqual({
    enabled: true,
    months: 12,
    tiers: program.tiers,
    rates: [{ itemId: 'm1', categoryId: null, permille: 0 }],
    boosts: program.boosts.map((b) => b.boost),
    limits: program.limits,
    version: 7,
  })
})

describe('chỗ sai nói đúng tên dòng', () => {
  const [low, high] = draftOf(program).tiers
  test.each<[Partial<Draft>, string]>([
    [{ months: '40' }, 'Điểm dùng được từ 1 tới 36 tháng'],
    [{ tiers: [newTier()] }, 'Nhập tên hạng 1'],
    [
      { tiers: [{ ...newTier(), name: 'A', percent: '20,1' }] },
      'A: tích từ 0 tới 20%, lẻ tới 0,1%',
    ],
    [
      { tiers: [low, { ...high, percent: '0,5' }] as Draft['tiers'] },
      'Bạc: không được tích ít hơn Thành viên',
    ],
    [
      { rates: draftOf(program).rates.map((r) => ({ ...r, percent: '' })) },
      'Thuốc lá: tích từ 0 tới 20%, lẻ tới 0,1%',
    ],
    [{ boosts: [newBoost(TODAY)] }, 'Nhập tên đợt 1'],
    [
      { boosts: [{ ...newBoost(TODAY), name: 'Dài', endsOn: '2027-03-31' }] },
      'Dài: dài nhất 92 ngày',
    ],
    [{ minUse: 1500 }, 'Dùng ít nhất theo nghìn: 1.000, 2.000…'],
    [{ maxPoints: 0 }, 'Trần mỗi bill phải lớn hơn 0, hoặc để trống'],
    [{ maxUsePercent: '0' }, 'Điểm trả được từ 1 tới 100% bill'],
  ])('%#', (over, message) => {
    expect(check(with_(over))).toBe(message)
  })
  test('đúng 92 ngày thì được', () => {
    const boosts = [{ ...newBoost(TODAY), name: 'Vừa', endsOn: '2027-03-30' }]
    expect(check(with_({ boosts }))).toBeUndefined()
  })
})

test('hộp hỏi lại nêu mức cao nhất, tính cả đợt nhân chưa hết', () => {
  expect(highestText(with_({}), TODAY)).toBe('Cao nhất 3% tiền hàng, không có trần.')
  expect(highestText(with_({ maxPoints: 50_000 }), '2027-02-01')).toBe(
    'Cao nhất 1,5% tiền hàng, nhiều nhất 50.000 điểm mỗi bill.',
  )
  expect(highestText(with_({ enabled: false }), TODAY)).toContain('không tích thêm')
})

test('lý do của từng mặt hàng', () => {
  const line = { itemId: 'm', name: 'Phở', paid: 1000, permille: 30, points: 60 } as const
  expect(reasonText({ ...line, basis: 'TIER', tenths: 20, boostName: 'Tết' }, 'Bạc')).toBe(
    'Hạng Bạc 3%, Tết ×2',
  )
  expect(reasonText({ ...line, basis: 'CATEGORY', tenths: 10 }, undefined)).toBe('Theo nhóm 3%')
})
