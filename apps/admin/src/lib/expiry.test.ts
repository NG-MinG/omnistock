import { describe, expect, it } from 'vitest'
import { daysUntil, parseDay, timeLeft, typeDay } from './expiry'

const NOW = Date.parse('2026-12-24T18:00:00Z') // 01:00 ngày 25 ở Việt Nam

describe('typeDay', () => {
  it('chèn dấu gạch khi chỉ gõ số', () => {
    let shown = ''
    for (const key of '250627') shown = typeDay(shown + key)
    expect(shown).toBe('25/06/27')
    expect(typeDay('25062027')).toBe('25/06/2027')
  })
  it('xóa lùi được, và để yên cách gõ có dấu', () => {
    expect(typeDay('25/0')).toBe('25/0')
    expect(typeDay('25/')).toBe('25/')
    expect(typeDay('5/6/27')).toBe('5/6/27')
  })
})

describe('parseDay', () => {
  it.each([
    ['25/06/27', '2027-06-25'],
    ['5/6/2027', '2027-06-05'],
    ['29/02/2028', '2028-02-29'],
    ['29/02/2027', null],
    ['31/04/27', null],
    ['06/25/27', null],
    ['25/06', null],
    ['25/06/202', null],
  ])('%s', (text, day) => expect(parseDay(text)).toBe(day))
})

it('đếm theo ngày trên lịch Việt Nam', () => {
  expect(daysUntil('2026-12-25', NOW)).toBe(0)
  expect(daysUntil('2026-12-24', NOW)).toBe(-1)
})

it('nói còn bao lâu', () => {
  expect(timeLeft('2026-12-22', NOW)).toBe('Quá 3 ngày')
  expect(timeLeft('2026-12-25', NOW)).toBe('Hết hôm nay')
  expect(timeLeft('2027-01-01', NOW)).toBe('Còn 7 ngày')
  expect(timeLeft('2027-06-25', NOW)).toBe('Còn 6 tháng')
  expect(timeLeft('2029-06-25', NOW)).toBe('Còn 2 năm')
})
