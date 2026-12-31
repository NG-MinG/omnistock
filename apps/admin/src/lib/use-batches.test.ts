import { expect, test } from 'vitest'
import { BATCH, batchOf, nextBatch } from './use-batches'

const rows = (count: number) => Array.from({ length: count }, (_, i) => ({ id: count - i }))

test('còn dòng cũ hơn thì xin tiếp từ dòng cuối đang hiện, không phải dòng dư', () => {
  const page = rows(BATCH + 1)
  expect(batchOf(page)).toHaveLength(BATCH)
  expect(nextBatch(page)).toBe(batchOf(page).at(-1)?.id)
})

test('vừa đủ một mẻ thì đã hết, không mời tải thêm trang trống', () => {
  expect(nextBatch(rows(BATCH))).toBeUndefined()
  expect(nextBatch([])).toBeUndefined()
})
