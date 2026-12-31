import { describe, expect, it } from 'vitest'
import type { StockLevelView } from '@/api/generated/api'
import { toCsv } from '@/lib/csv'
import { amountOf, type Plan, planOf, SAMPLE } from './import'

const level = (name: string, unit: string, onHand: number, active = true) =>
  ({ id: `id ${name}`, name, unit, onHand, active }) as StockLevelView
const read = (text: string, stock: StockLevelView[] = []) => planOf(text, stock) as Plan
const why = (text: string, stock?: StockLevelView[]) => read(text, stock).wrong.map((w) => w.why)

describe('nhập tồn đầu kỳ', () => {
  it('đổi kg, lít ra đơn vị của sổ; đơn vị khác là đếm', () => {
    const { items, wrong } = read('Bò\tKg\t12,5\t2\nSữa\tLÍT\t0,75\nMuối\tg\t300\nBia\tlon\t1.200')
    expect(wrong).toEqual([])
    expect(items.map((i) => [i.name, i.unit, i.quantity, i.lowAt])).toEqual([
      ['Bò', 'g', 12_500, 2_000],
      ['Sữa', 'ml', 750, 0],
      ['Muối', 'g', 300, 0],
      ['Bia', 'lon', 1_200, 0],
    ])
  })

  it('có tiêu đề thì cột đứng đâu cũng được', () => {
    const { items } = read('Số lượng;ĐVT;Tên hàng\n3;hộp;Trà')
    expect(items).toMatchObject([{ line: 2, name: 'Trà', unit: 'hộp', quantity: 3 }])
  })

  it.each([
    ['1.250', 1000],
    ['1,250', 1000],
    ['12.500', 1000],
  ])('hàng cân ghi %s thì hỏi lại, không đoán', (text, factor) => {
    expect(amountOf(text, factor)).toMatch(/Không rõ/)
  })

  it.each([
    ['1.250', 1, 1_250],
    ['1,250', 1, 1_250],
    ['0.500', 1000, 500],
    ['0,500', 1000, 500],
    ['1250', 1000, 1_250_000],
    ['', 1, 0],
  ])('%s hệ số %d là %d', (text, factor, expected) => {
    expect(amountOf(text, factor)).toBe(expected)
  })

  it('báo lỗi đúng dòng, các dòng khác vẫn dùng được', () => {
    const plan = read(
      'A\tcái\t-3\nB\tcái\t2,5\nC\tcái\tba\n\tcái\t1\nD\t\t1\nE\tcái\t4\nF\tkg\t9999999',
    )
    expect(plan.wrong.map((w) => w.line)).toEqual([1, 2, 3, 4, 5, 7])
    expect(plan.items.map((i) => i.name)).toEqual(['E'])
  })

  it('không bao giờ cộng chồng lên mặt hàng đang có tồn, kể cả tồn âm', () => {
    const stock = [level('Thịt bò', 'g', 5_000), level('Bia', 'lon', -2), level('Trà', 'hộp', 0)]
    const plan = read('THỊT  BÒ\tkg\t9\nBia\tlon\t9\ntrà\thộp\t9', stock)
    expect(plan.skipped.map((s) => s.why)).toEqual([
      'Đang có 5 kg. Dùng Kiểm kê để sửa',
      'Đang có -2 lon. Dùng Kiểm kê để sửa',
    ])
    expect(plan.items).toMatchObject([{ existingId: 'id Trà', quantity: 9 }])
  })

  it('đơn vị khác sổ hoặc mặt hàng đã ngừng thì báo', () => {
    const stock = [level('Trà', 'hộp', 0), level('Đường', 'g', 0, false)]
    expect(why('Trà\tkg\t1\nĐường\tkg\t1', stock)).toEqual([
      'Kho đang tính theo hộp, không phải kg',
      'Đang ngừng dùng. Bật lại ở màn Kho trước',
    ])
  })

  it('hàng hóa đang đếm theo kg thì giữ đơn vị đó', () => {
    expect(read('Gạo\tkg\t7', [level('Gạo', 'kg', 0)]).items).toMatchObject([
      { unit: 'kg', quantity: 7 },
    ])
  })

  it('trùng trong bảng thì giữ dòng đầu; tồn trống thì chỉ tạo', () => {
    const plan = read('Trà\thộp\t\ntrà\thộp\t9')
    expect(plan.items).toMatchObject([{ quantity: 0, existingId: null }])
    expect(plan.skipped).toMatchObject([{ line: 2, why: 'Trùng dòng 1' }])
  })

  it('giá vốn là giá một đơn vị trong bảng; trống hay 0 là chưa biết', () => {
    const { items } = read(
      'Tên\tĐVT\tTồn\tGiá vốn\nBò\tkg\t12,5\t250.000\nSữa\tml\t300\t33\nBia\tlon\t240\t\nTrà\thộp\t5\t0\nMuối\tkg\t\t9.000',
    )
    expect(items.map((i) => i.worth)).toEqual([3_125_000, 9_900, null, null, null])
  })

  it('giá vốn không đọc được hoặc quá lớn thì báo đúng dòng', () => {
    expect(why('Bò\tkg\t1\t\t250k\nBia\tlon\t240\t\t9.000.000')).toEqual([
      'Giá vốn: Không đọc được số tiền “250k”',
      'Giá vốn: Số tiền quá lớn',
    ])
  })

  it('hạn dùng đọc ngày trước tháng sau; ngày không có thật thì báo', () => {
    const head = 'Tên\tĐVT\tTồn\tHSD\n'
    const { items } = read(
      `${head}Sữa\tlít\t2\t5/6/27\nBơ\thộp\t2\t2027-06-05\nBia\tlon\t2\t\nKem\thộp\t2\t29.02.2028`,
    )
    expect(items.map((i) => i.expiresOn)).toEqual(['2027-06-05', '2027-06-05', null, '2028-02-29'])
    expect(
      why(
        `${head}A\tcái\t1\t12/25/2027\nB\tcái\t1\t29/02/2027\nC\tcái\t1\t6/27\nD\tcái\t1\t1/1/1999`,
      ),
    ).toEqual([
      'Hạn dùng: Không đọc được ngày “12/25/2027”. Viết ngày trước: 31/03/2027',
      'Hạn dùng: Không đọc được ngày “29/02/2027”. Viết ngày trước: 31/03/2027',
      'Hạn dùng: Không đọc được ngày “6/27”. Viết ngày trước: 31/03/2027',
      'Hạn dùng: Năm phải từ 2000 tới 2100',
    ])
  })

  it('mặt hàng đã có mà chưa bật theo dõi hạn thì báo, không lặng lẽ bỏ ngày', () => {
    const row = 'Trà\thộp\t2\t\t\t31/03/2027'
    expect(why(row, [level('Trà', 'hộp', 0)])).toEqual([
      'Mặt hàng chưa bật Theo dõi hạn dùng. Bật ở màn Kho trước',
    ])
    const tracked = { ...level('Trà', 'hộp', 0), tracksExpiry: true }
    expect(read(row, [tracked]).items).toMatchObject([{ expiresOn: '2027-03-31' }])
  })

  it('số lô đi kèm hạn dùng', () => {
    const head = 'Tên\tĐơn vị\tTồn\tHSD\tSố lô\n'
    expect(read(`${head}Kem\ttuýp\t5\t31/03/2027\tAB12`).items).toMatchObject([{ lot: 'AB12' }])
    expect(why(`${head}Kem\ttuýp\t5\t\tAB12`)).toEqual(['Có số lô thì phải có hạn dùng'])
    expect(why(`${head}Kem\ttuýp\t5\t31/03/2027\t${'A'.repeat(41)}`)).toEqual([
      'Số lô dài quá 40 ký tự',
    ])
  })

  it('thiếu cột thì nói thiếu cột nào; tệp mẫu đọc lại không lỗi', () => {
    expect(planOf('Tên\tĐơn vị\nTrà\thộp', [])).toBe('Thiếu cột Tồn.')
    const plan = read(toCsv(SAMPLE))
    expect([plan.items.length, plan.wrong.length]).toEqual([4, 0])
  })
})
