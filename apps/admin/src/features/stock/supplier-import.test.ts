import { describe, expect, it } from 'vitest'
import type { SupplierDebtView } from '@/api/generated/api'
import { toCsv } from '@/lib/csv'
import { type Plan, planOf, SAMPLE } from './supplier-import'

const have = (name: string, active = true) => ({ id: name, name, active }) as SupplierDebtView
const read = (text: string, known: SupplierDebtView[] = [], owner = true) =>
  planOf(text, known, owner) as Plan

describe('nhập nhà cung cấp từ bảng', () => {
  it('chỉ có một cột tên cũng nhận; số điện thoại lạ giữ nguyên', () => {
    expect(read('Cô Hoa\nChú Ba').rows.map((s) => s.name)).toEqual(['Cô Hoa', 'Chú Ba'])
    expect(
      read('SĐT;Nhà cung cấp;Công nợ\n903111222;Cô Hoa;2.500.000\n028 3822 1234 (12);Bia;').rows,
    ).toMatchObject([
      { name: 'Cô Hoa', phone: '0903111222', debt: 2_500_000 },
      { name: 'Bia', phone: '028 3822 1234 (12)', debt: 0 },
    ])
  })

  it('tên đã có thì bỏ qua cả nợ; tên đã ngừng mua thì thêm mới', () => {
    const plan = read('CÔ  HOA\t\t500.000\nChú Ba\ncô hoa\nchú ba', [
      have('Cô Hoa'),
      have('Chú Ba', false),
    ])
    expect(plan.rows.map((s) => s.name)).toEqual(['Chú Ba'])
    expect(plan.repeated.map((r) => r.line)).toEqual([1, 3, 4])
    expect(plan.repeated[0]?.why).toMatch(/^Đã có tên này, chưa ghi nợ 500\.000/)
    expect(plan.repeated[2]?.why).toBe('Trùng dòng 2')
  })

  it('lỗi đúng dòng; quản lý không nhập được nợ cũ', () => {
    expect(read('\t0903111222\nA\t\t-5\nB\t\t10k\nC').wrong.map((w) => w.line)).toEqual([1, 2, 3])
    const plan = read('A\t\t5000\nB', [], false)
    expect(plan.wrong).toMatchObject([{ line: 1, why: 'Chỉ chủ cửa hàng ghi được nợ cũ' }])
    expect(plan.rows).toHaveLength(1)
  })

  it('số ngày được nợ: để trống thì theo cả quán, ghi sai thì báo đúng dòng', () => {
    const plan = read('Tên;Trả trong (ngày)\nA;30\nB;\nC;45 ngày\nD;0\nE;400\nG;cuối tháng')
    expect(plan.rows.map((s) => s.termDays)).toEqual([30, null, 45, 0])
    expect(plan.wrong.map((w) => w.line)).toEqual([6, 7])
  })

  it('tệp mẫu tự đọc lại được', () => {
    const plan = read(toCsv(SAMPLE))
    expect([plan.rows.length, plan.wrong.length]).toEqual([3, 0])
  })
})
