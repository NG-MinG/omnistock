import { describe, expect, it } from 'vitest'
import { toCsv } from '@/lib/csv'
import { moneyOf, phoneOf } from '@/lib/table'
import { type Plan, planOf, SAMPLE } from './import'

const read = (text: string, owner = true) => planOf(text, owner) as Plan

describe('nhập khách từ bảng', () => {
  it.each([
    ['0901 234 567', '0901234567'],
    ['+84 901.234.567', '0901234567'],
    ['84901234567', '0901234567'],
    ['901234567', '0901234567'],
    ['12345', null],
    ['09o1234567', null],
  ])('số %s thành %s', (typed, wanted) => expect(phoneOf(typed)).toBe(wanted))

  it.each([
    ['', 0],
    ['350000', 350_000],
    ['1.350.000 ₫', 1_350_000],
    ['1,350,000đ', 1_350_000],
  ])('tiền %s là %s', (typed, wanted) => expect(moneyOf(typed)).toBe(wanted))

  it.each(['-5000', '350,5', '1.35', '350k', '9.999.999.999', '1.000,000'])(
    'tiền %s không đoán',
    (typed) => expect(moneyOf(typed)).toBeTypeOf('string'),
  )

  it('có tiêu đề thì cột đứng đâu cũng được, không có thì theo thứ tự', () => {
    const want = [{ name: 'Mai', phone: '0912000111', debt: 20_000, limit: 0 }]
    expect(read('SĐT;Còn nợ;Họ và tên\n912000111;20.000;Mai').customers).toMatchObject(want)
    expect(read('Mai\t0912000111\t20.000').customers).toMatchObject(want)
  })

  it('lỗi đúng dòng, dòng khác vẫn thêm; trùng số giữ dòng đầu', () => {
    const plan = read(
      'Tên\tSĐT\tNợ\n\t0912000111\nAn\t\nBình\t123\nCúc\t0912000112\t-1\nDung\t0912000113\nEm\t+84912000113',
    )
    expect(plan.wrong.map((w) => w.line)).toEqual([2, 3, 4, 5])
    expect(plan.customers.map((c) => c.name)).toEqual(['Dung'])
    expect(plan.repeated).toMatchObject([{ line: 7, why: 'Trùng số với dòng 6' }])
  })

  it('quản lý không nhập được nợ cũ', () => {
    const plan = read('An\t0912000111\t50000\nBình\t0912000112\t', false)
    expect(plan.wrong).toMatchObject([{ line: 1, why: 'Chỉ chủ cửa hàng ghi được nợ cũ' }])
    expect(plan.customers).toHaveLength(1)
  })

  it('tệp mẫu tự đọc lại được', () => {
    const plan = read(toCsv(SAMPLE))
    expect(plan.wrong).toEqual([])
    expect(plan.customers).toHaveLength(3)
  })
})
