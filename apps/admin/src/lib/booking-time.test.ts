import { afterEach, expect, test } from 'vitest'
import { clockOf, slots, startOf } from './booking-time'
import { businessDay, closeDaysAt } from './format'

afterEach(() => closeDaysAt(4))

const clocks = (day: string, keep: string, now: number) => slots(day, keep, now).map((s) => s.value)

test('giờ ở quán đổi sang giờ máy chủ và ngược lại', () => {
  const iso = startOf('2026-12-24', '19:15')
  expect(iso).toBe('2026-12-24T12:15:00.000Z')
  expect(clockOf(iso)).toBe('19:15')
})

test('hẹn sau nửa đêm là ngày hôm sau trên lịch, vẫn thuộc ngày kinh doanh đã chọn', () => {
  const iso = startOf('2026-12-31', '00:30')
  expect(iso).toBe('2026-12-31T17:30:00.000Z')
  expect(businessDay(Date.parse(iso))).toBe('2026-12-31')
  expect(slots('2026-12-31', '', 0).at(-1)).toEqual({ value: '03:45', label: '03:45 (01/01)' })
})

test('quán chốt ngày lúc nửa đêm thì không có giờ sau nửa đêm, chốt muộn thì bắt đầu muộn', () => {
  closeDaysAt(0)
  expect(clocks('2026-12-24', '', 0).at(-1)).toBe('23:45')
  expect(startOf('2026-12-24', '00:30')).toBe('2026-12-23T17:30:00.000Z')
  closeDaysAt(6)
  expect(clocks('2026-12-24', '', 0)[0]).toBe('06:00')
  expect(clocks('2026-12-24', '', 0).at(-1)).toBe('05:45')
})

test('hôm nay chỉ còn giờ chưa qua, ngày khác thì đủ, giờ đang có không mất', () => {
  const now = Date.parse('2026-12-24T19:00:00+07:00')
  expect(clocks('2026-12-24', '', now)[0]).toBe('19:15')
  expect(clocks('2026-12-25', '', now)[0]).toBe('05:00')
  expect(clocks('2026-12-24', '18:30', now).slice(0, 2)).toEqual(['18:30', '19:15'])
  const late = Date.parse('2026-12-25T00:50:00+07:00')
  expect(clocks('2026-12-24', '', late)[0]).toBe('01:00')
})
