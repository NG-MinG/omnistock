import { expect, test } from 'vitest'
import { COMMISSION_STAGES } from './commission-state'

test('mỗi khoản hoa hồng nằm ở đúng một nút lọc', () => {
  const [all, ...rest] = COMMISSION_STAGES
  expect(rest.flatMap((s) => s.states).sort()).toEqual([...(all?.states ?? [])].sort())
})
