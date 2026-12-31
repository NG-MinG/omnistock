import { expect, test } from 'vitest'
import type { OrderListEntry } from '@/api/generated/api'
import { stageOf } from './stages'

const stage = (due: number, over: Partial<OrderListEntry> = {}) =>
  stageOf({ due, pendingCancels: 0, awaitingReturn: false, ...over } as OrderListEntry)

test('đơn nằm ở việc gấp nhất của nó', () => {
  expect(stage(50_000)).toBe('UNPAID')
  expect(stage(0)).toBe('READY')
  expect(stage(-20_000)).toBe('READY')
  expect(stage(0, { pendingCancels: 1 })).toBe('WAITING')
  expect(stage(0, { awaitingReturn: true })).toBe('WAITING')
})
