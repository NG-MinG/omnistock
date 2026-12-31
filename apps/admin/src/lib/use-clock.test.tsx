import { act, render, screen } from '@testing-library/react'
import { afterEach, expect, test, vi } from 'vitest'
import { elapsed } from './format'
import { useClock } from './use-clock'

afterEach(() => vi.useRealTimers())

test('số phút chạy tiếp dù không có dữ liệu mới', () => {
  vi.useFakeTimers()
  vi.setSystemTime('2026-12-25T03:00:00Z')
  function Waiting() {
    useClock()
    return <p>{elapsed('2026-12-25T02:55:00Z')}</p>
  }
  render(<Waiting />)
  const before = screen.getByRole('paragraph').textContent
  act(() => vi.advanceTimersByTime(120_000))
  expect(before).toContain('5')
  expect(screen.getByRole('paragraph').textContent).toContain('7')
})
