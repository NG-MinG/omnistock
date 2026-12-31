import { describe, expect, it } from 'vitest'
import { toCsv } from '@/lib/csv'
import { readXlsx } from '@/lib/xlsx'
import { BUYER, sheetFile, shopeeRows, tiktokRows, xlsxOf, zipOf } from '../../../e2e/market-files'
import {
  askedOf,
  instantOf,
  type Market,
  type MarketFile,
  ordersOf,
  type Picks,
  readsDayFirst,
  rowsOfText,
  stateOf,
  tableOf,
  vndOf,
} from './market-file'

function read(rows: string[][], market: Market, picks: Picks = {}, pasted = false): MarketFile {
  const table = tableOf(rows, market, pasted)
  if (typeof table === 'string') throw new Error(table)
  expect(askedOf(table, picks)).toBeNull()
  const file = ordersOf(table, picks)
  if (typeof file === 'string') throw new Error(file)
  return file
}
const AT = '2026-12-01 10:00'
const RECEIVED =
  'Người mua xác nhận đã nhận được hàng, tuy nhiên Người mua vẫn có thể gửi yêu cầu Trả hàng/Hoàn tiền tới ngày 2026-12-20.'

const shopee = shopeeRows([
  {
    code: '261201AAA',
    at: AT,
    sku: 'AO-1',
    quantity: 2,
    list: 100_000,
    off: 20_000,
    voucher: 10_000,
    platform: 30_000,
    status: RECEIVED,
  },
  {
    code: '261201AAA',
    at: AT,
    sku: 'QUAN-1',
    list: 50_000,
    voucher: 10_000,
    platform: 30_000,
    status: RECEIVED,
  },
  { code: '261202BBB', at: '2026-12-02 11:00', name: 'Mũ', variant: 'Đỏ', list: 80_000 },
])
const tiktok = tiktokRows([
  {
    code: '576123456789012345',
    at: '2026-12-17 15:30',
    sku: 'S1',
    quantity: 1,
    list: 200_000,
    off: 20_000,
    platform: 15_000,
  },
  {
    code: '576123456789012000',
    at: '2026-12-13 08:00',
    sku: 'S2',
    quantity: 3,
    list: 30_000,
    status: 'Đã vận chuyển',
  },
])

describe('file Shopee', () => {
  it('gộp dòng thành đơn, tiền sau giảm của shop, voucher chỉ tính một lần', () => {
    const { orders, stray, absent } = read(shopee, 'SHOPEE')
    expect(orders).toMatchObject([
      {
        code: '261201AAA',
        state: 'SOLD',
        orderedAt: '2026-12-01T03:00:00.000Z',
        voucher: 10_000,
        lines: [
          { listing: { sku: 'AO-1' }, quantity: 2, amount: 180_000 },
          { listing: { sku: 'QUAN-1' }, quantity: 1, amount: 50_000 },
        ],
      },
      { code: '261202BBB', lines: [{ listing: { name: 'Mũ', variant: 'Đỏ' }, amount: 80_000 }] },
    ])
    expect(orders.map((o) => o.problem)).toEqual([undefined, undefined])
    expect([stray, absent]).toEqual([[], []])
  })
  it('xlsx, csv, bảng dán và cột đảo thứ tự đều ra như nhau', async () => {
    const wanted = read(shopee, 'SHOPEE')
    const turned = shopee.map((r) => [...r].reverse())
    expect(read(turned, 'SHOPEE')).toEqual(wanted)
    expect(read(await readXlsx(await xlsxOf(shopee)), 'SHOPEE')).toEqual(wanted)
    expect(read(rowsOfText(toCsv(shopee)), 'SHOPEE')).toEqual(wanted)
    expect(
      read(rowsOfText(shopee.map((r) => r.join('\t')).join('\r\n')), 'SHOPEE', {}, true),
    ).toEqual(wanted)
  })
  it('mã chung của sản phẩm không dùng cho hàng có phân loại', () => {
    const rows = shopee.map((r) => [...r])
    const at = rows[0]?.indexOf('SKU sản phẩm') as number
    for (const r of rows.slice(1)) r[at] = 'CHUNG'
    const listing = read(rows, 'SHOPEE').orders[1]?.lines[0]?.listing
    expect(listing).toEqual({ name: 'Mũ', variant: 'Đỏ' })
  })
  it('giá ưu đãi có ghi mà khác thì không tự chọn số nào', () => {
    const rows = shopee.map((r) => [...r])
    const at = rows[0]?.indexOf('Giá ưu đãi') as number
    ;(rows[3] as string[])[at] = '70000.00'
    expect(read(rows, 'SHOPEE').orders[1]?.problem).toMatch(/không khớp/)
    ;(rows[3] as string[])[at] = '80000.00'
    expect(read(rows, 'SHOPEE').orders[1]?.problem).toBeUndefined()
  })
  it('voucher khác nhau giữa các dòng, dòng thiếu mã đơn: đơn đó không ghi', () => {
    const rows = shopee.map((r) => [...r])
    ;(rows[2] as string[])[rows[0]?.indexOf('Mã giảm giá của Shop') as number] = '5000.00'
    expect(read(rows, 'SHOPEE').orders[0]?.problem).toMatch(/Voucher/)
    ;(rows[3] as string[])[0] = ''
    const file = read(rows, 'SHOPEE')
    expect(file.orders).toHaveLength(1)
    expect(file.stray).toEqual([4])
    expect(file.orders[0]?.problem).toMatch(/không có mã đơn/)
  })
  it('thiếu cột voucher thì vẫn đọc nhưng nói ra', () => {
    const rows = shopee.map((r) => r.map((c) => (c === 'Mã giảm giá của Shop' ? 'Cột lạ' : c)))
    expect(read(rows, 'SHOPEE').absent).toEqual(['Mã giảm giá của Shop'])
  })
})

describe('file TikTok Shop', () => {
  it('bỏ dòng giải thích, không trừ phần sàn tài trợ, giữ đủ 18 số của mã', async () => {
    const wanted = read(tiktok, 'TIKTOK_SHOP')
    expect(wanted.orders).toMatchObject([
      {
        code: '576123456789012345',
        orderedAt: '2026-12-17T08:30:32.000Z',
        lines: [{ amount: 180_000 }],
        problem: undefined,
      },
      { code: '576123456789012000', lines: [{ quantity: 3, amount: 90_000 }], problem: undefined },
    ])
    expect(read(await readXlsx(await xlsxOf(tiktok, true)), 'TIKTOK_SHOP')).toEqual(wanted)
  })
  it('chọn nhầm sàn thì nói đúng tên sàn của file', () => {
    expect(tableOf(tiktok, 'SHOPEE')).toMatch(/TikTok Shop/)
    expect(tableOf(shopee, 'TIKTOK_SHOP')).toMatch(/Shopee/)
  })
})

describe('mã đơn bị Excel làm hỏng', () => {
  const code = (text: string, pasted = false) =>
    read(shopeeRows([{ code: text, at: AT, list: 1000 }]), 'SHOPEE', {}, pasted).orders[0]?.problem
  it('dạng E+17, và số cuối bằng 000 trong bảng dán', () => {
    for (const bad of ['5,76E+17', '5.76E+17', '5E17']) expect(code(bad)).toMatch(/mất các số cuối/)
    expect(code('576123456789012000', true)).toMatch(/mất các số cuối/)
    expect(code('576123456789012000')).toBeUndefined()
    expect(code('mã có cách')).toMatch(/không đúng dạng/)
  })
  it('ô số dài trong xlsx cũng là mã đã mất số', async () => {
    const rows = await readXlsx(
      await sheetFile(
        '<row r="1"><c r="B1"><v>576123456789012345</v></c><c><v>1.125</v></c><c><v>7</v></c></row>',
      ),
    )
    expect(rows).toEqual([['', expect.stringMatching(/e\+17$/), '1.1250', '7']])
  })
})

describe('trạng thái', () => {
  it.each([
    ['Hoàn thành', '', 'SOLD'],
    ['Đã giao', 'Yêu cầu bị từ chối', 'SOLD'],
    ['Hoàn thành', 'Đã Chấp Thuận Yêu Cầu', 'RETURNED'],
    ['Đã hoàn tất', 'Return/Refund', 'RETURNED'],
    ['Đã hủy', 'Cancel', 'CANCELLED'],
    ['Đã giao', 'Cancel', 'UNKNOWN'],
    ['Đã giao', 'Đang xét', 'UNKNOWN'],
    ['Chờ xác nhận', '', 'WAITING'],
    ['Đang chờ sao Hỏa', '', 'UNKNOWN'],
    ['', '', 'UNKNOWN'],
    [RECEIVED, '', 'SOLD'],
  ])('%s + "%s" là %s', (status, back, state) => {
    expect(stateOf(status, '', back)).toBe(state)
  })
  it('có số lượng trả thì là trả hàng, tạm giữ thì chờ', () => {
    expect(stateOf('Completed', 'Delivered', '', '1')).toBe('RETURNED')
    expect(stateOf('To ship', 'On hold')).toBe('WAITING')
  })
})

it('số tiền: đọc đúng hoặc nói không đọc được', () => {
  const cases: [string, number | null | undefined][] = [
    ['150000', 150_000],
    ['150.000', 150_000],
    ['VND 1,150,000', 1_150_000],
    ['₫150.000', 150_000],
    ['150000.00', 150_000],
    ['1,150,000.00', 1_150_000],
    ['0', 0],
    ['', null],
    ['1.1250', undefined],
    ['99.5', undefined],
    ['-20000', undefined],
    ['1.50.000', undefined],
  ]
  for (const [text, amount] of cases) expect([text, vndOf(text)]).toEqual([text, amount])
})

describe('ngày đặt', () => {
  it('ngày đọc được hai cách thì theo cả cột', () => {
    expect(readsDayFirst(['01/12/2026', '17/12/2026'])).toBe(true)
    expect(readsDayFirst(['01/12/2026', '12/17/2026'])).toBe(false)
    expect(readsDayFirst(['13/12/2026', '12/17/2026'])).toBeNull()
    expect(readsDayFirst(['01/12/2026 10:00:00'])).toBe(true)
    expect(readsDayFirst(['12/01/2026 10:00:00 PM'])).toBe(false)
  })
  it('giờ Việt Nam, ô ngày của Excel, ngày không có thật', () => {
    expect(instantOf('12/01/2026 10:23:45 PM', false)).toBe('2026-12-01T15:23:45.000Z')
    expect(instantOf('46357.5', true)).toBe('2026-12-01T05:00:00.000Z')
    expect(instantOf('31/02/2026', true)).toBeUndefined()
    expect(instantOf('01/12/2026', null)).toBeUndefined()
    expect(instantOf('hôm qua', true)).toBeUndefined()
  })
})

describe('cột lạ tên', () => {
  const renamed = shopee.map((r) =>
    r.map((c) => (c === 'Trạng Thái Đơn Hàng' ? 'Tình trạng' : c === 'Giá gốc' ? 'Đơn giá' : c)),
  )
  const table = tableOf(renamed, 'SHOPEE')
  if (typeof table === 'string') throw new Error(table)
  it('hỏi đúng cột thiếu, không mời chọn cột của người mua', () => {
    const asked = askedOf(table, {})
    expect(asked?.missing).toEqual(['status', 'amount'])
    expect(asked?.choices).toContain('Tình trạng')
    expect(asked?.choices.filter((c) => /người|điện thoại|địa chỉ/i.test(c))).toEqual([
      'Người bán trợ giá',
      'Tổng số tiền được người bán trợ giá',
    ])
  })
  it('chỉ rồi thì đọc theo cột đó; cột người mua thì không nhận dù bị ép', () => {
    const picks = { status: 'Tình trạng', amount: 'Đơn giá' }
    expect(read(renamed, 'SHOPEE', picks).orders[1]?.lines[0]?.amount).toBe(80_000)
    expect(askedOf(table, { ...picks, status: 'Tên Người nhận' })?.missing).toEqual(['status'])
  })
})

it('không giữ lại thông tin người mua', () => {
  for (const kept of [read(shopee, 'SHOPEE'), read(tiktok, 'TIKTOK_SHOP')]) {
    for (const secret of Object.values(BUYER)) expect(JSON.stringify(kept)).not.toContain(secret)
  }
})

describe('tệp không dùng được', () => {
  const line = (i: number) => ({ code: `DON-${i}`, at: AT, list: 1000 })
  it('trống, chỉ có tiêu đề, quá nhiều dòng, quá nhiều đơn', () => {
    expect(tableOf([['', ' ']], 'SHOPEE')).toMatch(/trống/)
    expect(tableOf(shopee.slice(0, 1), 'SHOPEE')).toMatch(/chưa có đơn/)
    expect(tableOf(shopeeRows(Array.from({ length: 2001 }, (_, i) => line(i))), 'SHOPEE')).toMatch(
      /2001 dòng/,
    )
    const many = tableOf(shopeeRows(Array.from({ length: 501 }, (_, i) => line(i))), 'SHOPEE')
    expect(typeof many === 'string' ? many : ordersOf(many, {})).toMatch(/501 đơn/)
  })
  it('hỏng, cụt, khai báo DTD, phình quá mức', async () => {
    const good = await xlsxOf(shopee)
    await expect(readXlsx(good.slice(0, 300))).rejects.toThrow(/hỏng/)
    await expect(readXlsx(new Uint8Array(100))).rejects.toThrow(/hỏng/)
    const evil = await zipOf({
      'xl/worksheets/sheet1.xml': '<!DOCTYPE x [<!ENTITY a "b">]><worksheet>&a;</worksheet>',
    })
    await expect(readXlsx(evil)).rejects.toThrow(/hỏng/)
    const bomb = await zipOf({ 'xl/worksheets/sheet1.xml': ' '.repeat(51_000_000) })
    expect(bomb.length).toBeLessThan(100_000)
    await expect(readXlsx(bomb)).rejects.toThrow(/quá lớn/)
  })
})

describe('lỗi tìm ra khi rà soát 30/12/2026', () => {
  it('trạng thái phụ: trả hàng thì là trả hàng, chữ lạ thì phải xem', () => {
    expect(stateOf('Completed', 'Refunded')).toBe('RETURNED')
    expect(stateOf('Completed', 'Returned')).toBe('RETURNED')
    expect(stateOf('Đã hoàn tất', 'Đang tranh chấp')).toBe('UNKNOWN')
    expect(stateOf('Unpaid', 'Đang tranh chấp')).toBe('UNKNOWN')
    expect(stateOf('Completed', 'Delivered')).toBe('SOLD')
    expect(stateOf('Đã hủy', 'Đang tranh chấp')).toBe('CANCELLED')
  })
  it('cột đã chỉ lần trước không đè lên cột máy nhận ra', () => {
    const { orders, picked } = read(shopee, 'SHOPEE', {
      amount: 'Giá gốc',
      status: 'Số lượng',
      sku: 'Tên sản phẩm',
    })
    expect(orders).toEqual(read(shopee, 'SHOPEE').orders)
    expect(picked).toEqual([])
  })
  it('đang dùng cột nào do người chỉ thì nói ra', () => {
    const rows = shopee.map((r) => r.map((c) => (c === 'Giá gốc' ? 'Tiền lạ' : c)))
    expect(read(rows, 'SHOPEE', { amount: 'Tiền lạ' }).picked).toEqual(['Tiền lạ'])
  })
  it.each([
    ['1.000', undefined],
    ['1,000', undefined],
    ['1000', undefined],
    ['0', undefined],
    ['12', 12],
    ['12.0', 12],
    ['12.00', 12],
  ])('số lượng "%s"', (text, quantity) => {
    const rows = shopeeRows([{ code: 'SL-1', at: AT, sku: 'A', list: 1000 }])
    ;(rows[1] as string[])[rows[0]?.indexOf('Số lượng') as number] = text
    const order = read(rows, 'SHOPEE').orders[0]
    expect(order?.lines[0]?.quantity).toBe(quantity)
    if (quantity === undefined) expect(order?.problem).toMatch(/Số lượng/)
  })
  it.each([
    ['SHOPEE', shopee.slice(1)],
    ['TIKTOK_SHOP', tiktok.slice(2)],
  ] as const)('bảng %s thiếu hàng tiêu đề thì dừng, không nuốt đơn đầu', (market, rows) => {
    expect(tableOf([...rows], market, true)).toMatch(/hàng tiêu đề/)
  })
  it.each([
    'Tên khách hàng',
    'Khách hàng',
    'Họ tên',
    'Họ và tên',
    'SĐT',
    'Số ĐT',
    'Email',
    'E-mail',
    'Customer Name',
    'Contact',
    'Tel',
    'Mobile',
    'Ten nguoi nhan',
    'So dien thoai',
    'Dia chi',
    'Tài khoản',
    'Zipcode',
  ])('không mời chọn cột "%s"', (header) => {
    const table = tableOf(
      shopee.map((r, i) => [
        ...r.map((c) => (c === 'Trạng Thái Đơn Hàng' ? 'Tình trạng' : c)),
        i === 0 ? header : 'x',
      ]),
      'SHOPEE',
    )
    if (typeof table === 'string') throw new Error(table)
    expect(askedOf(table, {})?.choices).not.toContain(header)
    expect(askedOf(table, {})?.choices).toEqual(
      expect.arrayContaining(['Tình trạng', 'Số lượng', 'Tổng số tiền được người bán trợ giá']),
    )
    expect(askedOf(table, { status: header })?.missing).toEqual(['status'])
  })
})
