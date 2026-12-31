import { describe, expect, it } from 'vitest'
import type { Menu } from '@/api/generated/api'
import { toCsv } from '@/lib/csv'
import { cellsOf, decode, MAX_ROWS } from '@/lib/table'
import { type Plan, planOf, priceOf, RETAIL_SAMPLE, SAMPLE } from './menu-table'

const empty: Menu = { categories: [], items: [], optionGroups: [], products: [] }
const some = {
  ...empty,
  categories: [{ id: 'c1', name: 'Món chính', position: 3, active: true, version: 0 }],
  items: [
    { name: 'Phở bò', price: 50_000, goods: null },
    { name: 'Bia', price: 20_000, goods: { unit: 'lon', barcodes: ['8931234567890'] } },
  ],
} as unknown as Menu
const plan = (text: string, menu = empty): Plan => {
  const result = planOf(text, menu)
  if (typeof result === 'string') throw new Error(result)
  return result
}
const names = (p: Plan) => p.items.map((i) => `${i.group}/${i.name}/${i.price}`)

describe('đọc bảng', () => {
  it('có tiêu đề thì theo tên cột, thứ tự nào cũng được', () => {
    const p = plan('Giá bán\tTên món\tGhi chú\tNHÓM\n45.000\tBún chả\tx\tMón chính')
    expect(names(p)).toEqual(['Món chính/Bún chả/45000'])
  })
  it('không tiêu đề thì theo thứ tự mẫu, ô nhóm trống lấy dòng trên', () => {
    const p = plan('Trà\tTrà đào\t30000\n\tTrà sữa\t35k\r\n\r\nCơm\tCơm gà\t45,000\n')
    expect(names(p)).toEqual(['Trà/Trà đào/30000', 'Trà/Trà sữa/35000', 'Cơm/Cơm gà/45000'])
    expect(p.newGroups).toEqual(['Trà', 'Cơm'])
  })
  it('CSV phẩy, chấm phẩy, ô trong ngoặc kép có xuống dòng', () => {
    expect(cellsOf('\uFEFFa;"b;1"\r\n"c ""d""";"e\nf"')).toEqual([
      ['a', 'b;1'],
      ['c "d"', 'e\nf'],
    ])
    expect(names(plan('Nhóm,Tên,Giá\nCơm,"Cơm gà, sốt cay","45,000"'))).toEqual([
      'Cơm/Cơm gà, sốt cay/45000',
    ])
  })
  it('tệp mẫu nhập lại không lỗi dòng nào', () => {
    const p = plan(toCsv(SAMPLE))
    expect(p.wrong).toEqual([])
    expect(p.items).toHaveLength(SAMPLE.length - 1)
    expect(p.items.at(-1)?.goods).toEqual({
      unit: 'chai',
      barcodes: [],
      tiers: [{ from: 24, price: 8_000 }],
    })
    const shop = plan(toCsv(RETAIL_SAMPLE))
    expect(shop.wrong).toEqual([])
    expect(shop.items.map((i) => [i.goods?.unit, i.measure, i.goods?.service])).toEqual([
      ['cái', undefined, undefined],
      ['đôi', undefined, undefined],
      ['cái', undefined, undefined],
      ['kg', 'KILOGRAM', undefined],
      ['lần', undefined, true],
    ])
    expect(shop.items[1]?.goods?.tiers).toEqual([
      { from: 10, price: 22_000 },
      { from: 50, price: 20_000 },
    ])
    expect(shop.items[2]?.goods?.warrantyMonths).toBe(12)
  })
  it('kiểu bán, giá sỉ, bảo hành không khớp nhau thì là dòng lỗi', () => {
    const p = plan(
      [
        'Nhóm\tTên\tGiá\tĐơn vị\tKiểu bán\tGiá sỉ\tBảo hành',
        'A\tLạ\t1000\tcái\tthuê',
        'A\tCân theo cái\t1000\tcái\tcân',
        'A\tCân có sỉ\t1000\tkg\tcân\t10: 900',
        'A\tSỉ thiếu đơn vị\t1000\t\t\t10: 900',
        'A\tSỉ đắt hơn\t1000\tcái\t\t10: 1000',
        'A\tSỉ lùi\t1000\tcái\t\t10: 900; 5: 800',
        'A\tSỉ một cái\t1000\tcái\t\t1: 900',
        'A\tSỉ chữ\t1000\tcái\t\tliên hệ',
        'A\tBảo hành năm\t1000\tcái\t\t\t1 năm',
        'A\tDịch vụ bảo hành\t1000\tlần\tdịch vụ\t\t12',
        'A\tMét vải\t1000\tmét\tCân\t',
        'A\tGội đầu\t1000\t\tDịch vụ\t\t',
      ].join('\n'),
    )
    expect(p.wrong.map((w) => w.line)).toEqual([2, 3, 4, 5, 6, 7, 8, 9, 10, 11])
    expect(p.items.map((i) => [i.name, i.measure, i.goods?.unit])).toEqual([
      ['Mét vải', 'METER', 'm'],
      ['Gội đầu', undefined, 'lần'],
    ])
  })
  it('bảng không dùng được thì nói cách sửa', () => {
    expect(planOf(' \n ', empty)).toMatch(/Chưa có dòng nào/)
    expect(planOf('Nhóm\tTên\nA\tB', empty)).toBe('Thiếu cột Giá.')
    expect(planOf('Phở bò\nBún chả', empty)).toMatch(/ba cột/)
    expect(planOf('Nhóm\tTên\tGiá', empty)).toMatch(/chỉ có dòng tiêu đề/)
    const many = Array.from({ length: MAX_ROWS + 1 }, (_, i) => `A\tMón ${i}\t1000`).join('\n')
    expect(planOf(many, empty)).toMatch(/501 dòng/)
  })
})

it.each([
  ['45000', 45_000],
  ['45.000', 45_000],
  ['1,250,000', 1_250_000],
  ['45.000 đ', 45_000],
  ['45.000 ₫', 45_000],
  ['45k', 45_000],
  ['0', 0],
  ['45', 45],
  ['45.5', null],
  ['45.000,50', null],
  ['-45000', null],
  ['liên hệ', null],
  ['1.000.000.001', null],
])('giá "%s" -> %s', (text, amount) => expect(priceOf(text)).toBe(amount))

describe('so với thực đơn đang có', () => {
  it('món đã có và dòng lặp thì bỏ qua, không đổi giá', () => {
    const p = plan('món chính\tPHỞ  BÒ\t55000\nMón chính\tBún\t1\nCơm\tBún\t2', some)
    expect(p.skipped.map((s) => s.why.replace(/\s/g, ' '))).toEqual([
      'Đã có, giữ giá 50.000 ₫',
      'Trùng dòng 2',
    ])
    expect(p.newGroups).toEqual([])
    expect(p.cheap).toBe(1)
  })
  it('chữ có dấu gõ kiểu khác vẫn là một tên', () => {
    expect(plan(`A\t${'Phở bò'.normalize('NFD')}\t50000`, some).items).toEqual([])
  })
  it('dòng sai nêu số dòng và lý do, dòng đúng vẫn dùng được', () => {
    const p = plan(
      [
        'Nhóm\tTên\tGiá\tĐơn vị\tMã vạch',
        'A\t\t1000',
        'A\tKhông giá\t',
        'A\tGiá chữ\tnăm chục',
        'A\tMã hỏng\t1000\tlon\t8,93E+12',
        'A\tMã trùng\t1000\tlon\t8931234567890',
        'A\tThiếu đơn vị\t1000\t\t8930000000000',
        `A\t${'x'.repeat(201)}\t1000`,
        'A\tĐúng\t1000\tlon\t8930000000001',
      ].join('\n'),
      some,
    )
    expect(p.wrong.map((w) => w.line)).toEqual([2, 3, 4, 5, 6, 7, 8])
    expect(p.wrong.map((w) => w.why).join('|')).toMatch(
      /Thiếu tên\|Thiếu giá\|Không đọc.*năm chục.*\|Excel.*\|.*đã dùng.*\|.*Đơn vị\|Tên dài quá 200/,
    )
    expect(p.items.map((i) => i.goods?.barcodes)).toEqual([['8930000000001']])
  })
})

it('tệp Excel, tệp sai kiểu chữ thì chỉ cách làm; UTF-16 của Excel đọc được', () => {
  const bytes = (...b: number[]) => new Uint8Array(b)
  expect(decode(bytes(0x50, 0x4b, 3, 4))).toHaveProperty('problem')
  expect(decode(bytes(0x50, 0x68, 0xf4))).toHaveProperty('problem') // "Phô" kiểu Windows-1258
  expect(decode(bytes(0xff, 0xfe, 0x41, 0, 0x09, 0))).toEqual({ text: 'A\t' })
  expect(decode(new TextEncoder().encode('Phở'))).toEqual({ text: 'Phở' })
})
