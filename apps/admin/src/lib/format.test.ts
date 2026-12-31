import { expect, test } from 'vitest'
import {
  businessDay,
  formatDateTime,
  formatDay,
  formatVnd,
  parseVnd,
  searchKey,
  shiftDay,
  shortElapsed,
} from './format'

test('tiền hiển thị theo kiểu Việt Nam', () => {
  expect(formatVnd(1250000)).toBe('1.250.000\u00a0₫')
})

test('đọc số tiền người dùng gõ', () => {
  expect(parseVnd('45.000')).toBe(45000)
  expect(parseVnd('0')).toBe(0)
  expect(parseVnd('')).toBeNull()
  expect(parseVnd('9'.repeat(20))).toBeNull()
})

test('giờ luôn theo Việt Nam dù máy đặt múi giờ khác', () => {
  expect(formatDateTime('2026-12-22T18:30:00Z')).toContain('01:30')
})

test('tìm không cần dấu', () => {
  expect(searchKey(' Trà Đào ')).toBe('tra dao')
})

test('bán lúc 01:00 thuộc ngày kinh doanh hôm trước', () => {
  expect(businessDay(Date.parse('2026-12-21T20:59:00Z'))).toBe('2026-12-21')
  expect(businessDay(Date.parse('2026-12-21T21:00:00Z'))).toBe('2026-12-22')
  expect(shiftDay('2027-01-01', -1)).toBe('2026-12-31')
  expect(formatDay('2026-12-22')).toBe('22/12/2026')
})

test('thời gian ngồi bản gọn cho ô bàn', () => {
  const now = Date.parse('2026-12-23T05:00:00Z')
  const ago = (minutes: number) => new Date(now - minutes * 60_000).toISOString()
  expect(shortElapsed(ago(-1), now)).toBe('0′')
  expect(shortElapsed(ago(48), now)).toBe('48′')
  expect(shortElapsed(ago(65), now)).toBe('1h05')
})
