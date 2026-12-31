import { expect, test } from 'vitest'
import type { RevenueYear } from '@/api/generated/api'
import { markNotice, percentOf } from './revenue-mark'

const year = (over: Partial<RevenueYear>): RevenueYear => ({
  year: 2026,
  mark: 1_000_000,
  soldBefore: 0,
  version: 0,
  sales: 0,
  refunded: 0,
  counted: 0,
  state: 'BELOW',
  months: [],
  stores: [],
  ...over,
})

test('còn thiếu một đồng thì không ghi 100%', () => {
  expect(percentOf(999_999, 1_000_000)).toBe(99)
  expect(percentOf(1_000_000, 1_000_000)).toBe(100)
})

test('chỉ nhắc khi sắp tới và khi đã tới mức', () => {
  expect(markNotice(year({}))).toBeNull()
  expect(markNotice(year({ mark: null, state: 'NOT_SET', counted: 9_000_000 }))).toBeNull()
  expect(markNotice(year({ state: 'NEAR', counted: 812_345 }))).toContain('81%')
  expect(markNotice(year({ state: 'REACHED', counted: 1_200_000 }))).toContain('đã tới mức')
})
