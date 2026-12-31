import { expect, test } from 'vitest'
import { changeText, datesText, scopeText, whenText } from './schedule-text'

test('nói khi nào lịch chạy', () => {
  const week = [1, 2, 3, 4, 5, 6, 7]
  expect(whenText({ from: '14:00', to: '17:00', days: week })).toBe('14:00–17:00')
  expect(whenText({ from: '14:00', to: '17:00', days: [1, 2, 3, 4, 5] })).toBe('14:00–17:00 T2–T6')
  expect(whenText({ days: [6, 7] })).toBe('Cả ngày T7, CN')
  expect(whenText({ days: week })).toBe('Cả ngày')
})

test('nói khoảng ngày', () => {
  expect(datesText({})).toBe('Không giới hạn ngày')
  expect(datesText({ startsOn: '2027-02-05', endsOn: '2027-02-05' })).toBe('Ngày 05/02/2027')
  expect(datesText({ startsOn: '2027-02-05', endsOn: '2027-02-08' })).toBe(
    '05/02/2027 – 08/02/2027',
  )
  expect(datesText({ endsOn: '2027-02-08' })).toBe('Tới hết 08/02/2027')
})

test('nói tăng hay giảm, áp cho đâu', () => {
  expect(changeText({ percent: -20 })).toBe('Giảm 20%')
  expect(changeText({ percent: 10 })).toBe('Tăng 10%')
  expect(changeText({ percent: null, amount: -10_000 })).toBe('Giảm 10.000\u00a0₫')
  expect(changeText({ amount: 5_000 })).toBe('Tăng 5.000\u00a0₫')
  expect(changeText({ fixedPrice: 29_000 })).toBe('Đồng giá 29.000\u00a0₫')
  expect(changeText({ fixedPrice: 90_000, tableTime: true })).toBe('Giá 90.000\u00a0₫')
  const schedule = {
    id: 'l1',
    name: 'Giờ vàng',
    percent: -20,
    categoryIds: ['c1'],
    storeId: 's1',
    days: [1],
    online: false,
    active: true,
  }
  const names = [new Map([['c1', 'Cà phê']]), new Map([['s1', 'Chi nhánh 1']])] as const
  expect(scopeText(schedule, ...names)).toBe('Cà phê, Chi nhánh 1')
  expect(scopeText({ ...schedule, categoryIds: [], storeId: null }, ...names)).toBe('Mọi món')
  expect(
    scopeText({ ...schedule, categoryIds: [], storeId: null, tableTime: true }, ...names),
  ).toBe('Tiền giờ của bàn')
})
