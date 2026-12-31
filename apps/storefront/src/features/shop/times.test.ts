import { expect, test } from 'vitest'
import { bookingDays, clock, openDays, whenOf } from './times'

const shop = { opensAt: 8 * 60, closesAt: 21 * 60, leadMinutes: 30, daysAhead: 7 }
const at = (text: string) => new Date(`${text}:00+07:00`)

test('giờ hẹn: bỏ giờ đã qua, giờ chưa kịp chuẩn bị và giờ đóng cửa', () => {
  const [today, tomorrow, ...rest] = openDays(shop, at('2026-12-24T18:40'))
  expect(today?.label).toBe('Hôm nay')
  expect(today?.times.map((t) => t.label)).toEqual(['19:30', '20:00', '20:30'])
  expect(tomorrow?.times[0]).toEqual({ label: '08:00', at: at('2026-12-25T08:00').toISOString() })
  expect(rest).toHaveLength(5)
})

test('hết giờ hôm nay thì bắt đầu từ ngày mai, kể cả gần nửa đêm', () => {
  expect(openDays(shop, at('2026-12-24T23:50'))[0]?.date).toBe('2026-12-25')
  expect(openDays(shop, at('2026-12-25T00:10'))[0]).toMatchObject({
    date: '2026-12-25',
    label: 'Hôm nay',
  })
})

test('ghi giờ gọn', () => {
  expect(clock(24 * 60)).toBe('24:00')
  const now = at('2026-12-24T18:40')
  expect(whenOf(at('2026-12-24T19:30').toISOString(), now)).toBe('19:30')
  expect(whenOf(at('2026-12-25T19:30').toISOString(), now)).toContain('25/12')
})

test('đặt bàn: theo giờ báo trước và số ngày cửa hàng đặt', () => {
  const days = bookingDays(
    { ...shop, bookingNoticeMinutes: 60, bookingDaysAhead: 30 },
    at('2026-12-24T18:40'),
  )
  expect(days).toHaveLength(30)
  expect(days[0]?.times.map((t) => t.label)).toEqual(['20:00', '20:30'])
})
