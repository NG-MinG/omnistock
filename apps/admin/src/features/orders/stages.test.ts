import { expect, test } from 'vitest'
import type { OrderListEntry } from '@/api/generated/api'
import { stageOf } from './stages'

const stage = (ready: number, waiting: number, due: number) =>
  stageOf({ ready, waiting, due } as OrderListEntry)

test('đơn nằm ở việc gấp nhất của nó', () => {
  expect(stage(1, 2, 50_000)).toBe('READY')
  expect(stage(0, 2, 50_000)).toBe('COOKING')
  expect(stage(0, 0, 50_000)).toBe('UNPAID')
  expect(stage(0, 0, 0)).toBe('DONE')
})
