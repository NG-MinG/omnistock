import { expect, test } from 'vitest'
import { changeOf, daysIn, periodText, presets, readPeriod, spans } from './period'

const today = '2026-12-23'
const named = (label: string, day = today) => presets(day).find((p) => p.label === label)

test('các khoảng chọn sẵn', () => {
  expect(named('7 ngày qua')).toMatchObject({ from: '2026-12-17', to: today })
  expect(named('Tuần này')).toMatchObject({ from: '2026-12-21', to: today })
  expect(named('Tuần này', '2026-12-27')).toMatchObject({ from: '2026-12-21' })
  expect(named('Tháng trước', '2026-03-05')).toMatchObject({ from: '2026-02-01', to: '2026-02-28' })
  expect(named('Tháng trước', '2026-01-05')).toMatchObject({ from: '2025-12-01', to: '2025-12-31' })
})

test('địa chỉ sai thì về 7 ngày qua', () => {
  const usual = { from: '2026-12-17', to: today }
  expect(readPeriod('2026-12-01', '2026-12-05', today)).toEqual({
    from: '2026-12-01',
    to: '2026-12-05',
  })
  for (const [from, to] of [
    ['2026-12-05', '2026-12-01'],
    ['2026-01-01', today],
    ['2026-12-20', '2026-12-30'],
    ['2026-13-40', today],
    [undefined, undefined],
  ] as const)
    expect(readPeriod(from, to, today)).toEqual(usual)
})

test('ngày không bán vẫn có cột, và gộp tuần không làm mất tiền', () => {
  const period = { from: '2026-12-01', to: today }
  const days = [
    { date: '2026-12-01', orders: 1, sales: 100 },
    { date: '2026-12-07', orders: 2, sales: 300 },
    { date: '2026-12-13', orders: 1, sales: 50 },
  ]
  expect(spans(period, days, 31).bars).toHaveLength(daysIn(period))
  const { weekly, bars } = spans(period, days, 14)
  expect(weekly).toBe(true)
  expect(bars.map((b) => [b.from, b.to, b.sales])).toEqual([
    ['2026-12-01', '2026-12-06', 100],
    ['2026-12-07', '2026-12-13', 350],
    ['2026-12-14', '2026-12-20', 0],
    ['2026-12-21', '2026-12-23', 0],
  ])
})

test('chữ và phần trăm', () => {
  expect(periodText({ from: '2026-12-17', to: today }, today)).toBe('17/12 – 23/12')
  expect(periodText({ from: today, to: today }, today)).toBe('23/12')
  expect(periodText({ from: '2025-12-31', to: '2026-01-02' }, today)).toBe(
    '31/12/2025 – 02/01/2026',
  )
  expect(changeOf(200, 150)).toBe(-25)
  expect(changeOf(0, 150)).toBeNull()
})
