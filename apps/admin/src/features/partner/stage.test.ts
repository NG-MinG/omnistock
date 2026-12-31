import { expect, test } from 'vitest'
import { isDue, stageOf, stepsOf } from './stage'

const AT = '2026-12-01T03:00:00Z'
const shop = {
  id: 'q',
  name: 'Quán',
  suspended: false,
  openedAt: AT,
  contact: {},
}
const joined = { ...shop, ownerJoinedAt: AT }
const withMenu = { ...joined, menuAddedAt: AT }
const sold = { ...withMenu, shiftOpenedAt: AT, firstSoldAt: AT }

test('cửa hàng kẹt ở mốc đầu tiên chưa đạt', () => {
  expect(stageOf(shop)).toBe('OWNER')
  expect(stageOf(joined)).toBe('MENU')
  expect(stageOf(withMenu)).toBe('SHIFT')
  expect(stageOf({ ...withMenu, shiftOpenedAt: AT })).toBe('SALE')
  // Mở ca trước khi có hàng: vẫn thiếu hàng.
  expect(stageOf({ ...joined, shiftOpenedAt: AT })).toBe('MENU')
})

test('quá 7 ngày không bán là nghỉ', () => {
  expect(stageOf({ ...sold, lastSoldOn: '2026-12-17' }, '2026-12-24')).toBe('SELLING')
  expect(stageOf({ ...sold, lastSoldOn: '2026-12-16' }, '2026-12-24')).toBe('QUIET')
})

test('danh sách việc đi theo mốc, việc chưa làm thì trống', () => {
  expect(stepsOf(sold).map((s) => !!s.at)).toEqual([true, true, false, true, true])
})

test('tới hẹn từ đúng ngày hẹn trở đi', () => {
  expect(isDue(shop, '2026-12-24')).toBe(false)
  expect(isDue({ ...shop, followUpOn: '2026-12-25' }, '2026-12-24')).toBe(false)
  expect(isDue({ ...shop, followUpOn: '2026-12-24' }, '2026-12-24')).toBe(true)
  expect(isDue({ ...shop, followUpOn: '2026-12-01' }, '2026-12-24')).toBe(true)
})
