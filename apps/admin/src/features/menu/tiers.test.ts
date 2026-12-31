import { expect, test } from 'vitest'
import { type TierDraft, tiersProblem, toTiers } from './tiers'

const draft = (from: number | null, price: number | null): TierDraft => ({
  id: `${from}-${price}`,
  from,
  price,
})

test('dòng trống bị bỏ qua, dòng dở phải điền đủ', () => {
  expect(toTiers([draft(10, 9000), draft(null, null)])).toEqual([{ from: 10, price: 9000 }])
  expect(tiersProblem([draft(null, null)], 10_000)).toBeUndefined()
  expect(tiersProblem([draft(10, null)], 10_000)).toMatch('nhập đủ')
})

test('mua nhiều hơn phải rẻ hơn, và rẻ hơn giá lẻ', () => {
  expect(tiersProblem([draft(10, 9000), draft(50, 8000)], 10_000)).toBeUndefined()
  expect(tiersProblem([draft(10, 10_000)], 10_000)).toMatch('thấp hơn giá bán')
  expect(tiersProblem([draft(10, 9000), draft(10, 8000)], 10_000)).toMatch('tăng dần')
  expect(tiersProblem([draft(10, 8000), draft(50, 8000)], 10_000)).toMatch('thấp hơn')
  expect(tiersProblem([draft(1, 8000)], 10_000)).toMatch('từ 2')
})
