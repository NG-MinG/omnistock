/**
 * Tự dựng file đơn của sàn cho test. Tên cột theo nguồn công khai (docs/specs/CHN-7, "Cấu trúc
 * file"), giá trị và người mua đều bịa. Chưa phải file thật.
 */

/** Có trong file, và không bao giờ được rời trình duyệt. */
export const BUYER = {
  user: 'khach_mua_thu_01',
  name: 'Người Nhận Thử',
  phone: '0900000001',
  address: 'Số 1 Đường Thử Nghiệm',
}

type Sold = {
  code: string
  /** `yyyy-mm-dd hh:mm`, giờ Việt Nam. */
  at: string
  status?: string
  back?: string
  sku?: string
  name?: string
  variant?: string
  quantity?: number
  /** Giá niêm yết một cái. */
  list: number
  /** Shop giảm cho cả dòng. */
  off?: number
  /** Sàn tự tài trợ cho cả dòng. */
  platform?: number
  /** Voucher của shop cho cả đơn, lặp ở mọi dòng. */
  voucher?: number
}

const SHOPEE = [
  'Mã đơn hàng',
  'Ngày đặt hàng',
  'Trạng Thái Đơn Hàng',
  'Trạng thái Trả hàng/Hoàn tiền',
  'SKU sản phẩm',
  'Tên sản phẩm',
  'SKU phân loại hàng',
  'Tên phân loại hàng',
  'Giá gốc',
  'Người bán trợ giá',
  'Tổng số tiền được người bán trợ giá',
  'Giá ưu đãi',
  'Số lượng',
  'Tổng số tiền Người mua thanh toán',
  'Tổng giá trị đơn hàng (VND)',
  'Mã giảm giá của Shop',
  'Mã giảm giá của Shopee',
  'Tổng số tiền người mua thanh toán',
  'Người Mua',
  'Tên Người nhận',
  'Số điện thoại',
  'Địa chỉ nhận hàng',
]

export const shopeeRows = (sold: Sold[]): string[][] => [
  SHOPEE,
  ...sold.map((s) => {
    const quantity = s.quantity ?? 1
    const sum = s.list * quantity - (s.off ?? 0)
    return [
      s.code,
      s.at,
      s.status ?? 'Hoàn thành',
      s.back ?? '',
      '',
      s.name ?? 'Áo thun cổ tròn',
      s.sku ?? '',
      s.variant ?? '',
      `${s.list}.00`,
      '0.00',
      `${s.off ?? 0}.00`,
      '',
      String(quantity),
      `${sum}.00`,
      `${sum + 15_000}.00`,
      `${s.voucher ?? 0}.00`,
      `${s.platform ?? 0}.00`,
      `${sum + 15_000}.00`,
      BUYER.user,
      BUYER.name,
      BUYER.phone,
      BUYER.address,
    ]
  }),
]

const TIKTOK = [
  'Order ID',
  'Order Status',
  'Order Substatus',
  'Cancelation/Return Type',
  'SKU ID',
  'Seller SKU',
  'Product Name',
  'Variation',
  'Quantity',
  'Sku Quantity of return',
  'SKU Unit Original Price',
  'SKU Subtotal Before Discount',
  'SKU Platform Discount',
  'SKU Seller Discount',
  'SKU Subtotal After Discount',
  'Order Amount',
  'Created Time',
  'Buyer Username',
  'Recipient',
  'Phone #',
  'Detail Address',
]
const EXPLAINED = TIKTOK.map((h) =>
  h === 'Order ID' ? 'Platform unique order ID.' : `About ${h}.`,
)

export const tiktokRows = (sold: Sold[]): string[][] => [
  TIKTOK,
  EXPLAINED,
  ...sold.map((s) => {
    const quantity = s.quantity ?? 1
    const before = s.list * quantity
    const after = before - (s.off ?? 0) - (s.platform ?? 0)
    const [day = '', time = ''] = s.at.split(' ')
    return [
      s.code,
      s.status ?? 'Đã hoàn tất',
      '',
      s.back ?? '',
      '1729000000000000001',
      s.sku ?? '',
      s.name ?? 'Áo thun cổ tròn',
      s.variant ?? '',
      String(quantity),
      '0',
      String(s.list),
      String(before),
      String(s.platform ?? 0),
      String(s.off ?? 0),
      String(after),
      String(after + 15_000),
      `${day.split('-').reverse().join('/')} ${time}:32`,
      BUYER.user,
      BUYER.name,
      BUYER.phone,
      BUYER.address,
    ]
  }),
]

const esc = (text: string) =>
  text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('"', '&quot;')
const column = (i: number): string =>
  (i >= 26 ? column(Math.floor(i / 26) - 1) : '') + String.fromCharCode(65 + (i % 26))

/** `apart`: mỗi ô một thẻ `row`, như file của TikTok Shop. */
export async function xlsxOf(rows: string[][], apart = false): Promise<Uint8Array<ArrayBuffer>> {
  const strings = [...new Set(rows.flat())]
  const place = new Map(strings.map((s, i) => [s, i]))
  const cell = (text: string, r: number, c: number) =>
    apart
      ? `<c r="${column(c)}${r}" t="inlineStr"><is><t>${esc(text)}</t></is></c>`
      : `<c r="${column(c)}${r}" t="s"><v>${place.get(text)}</v></c>`
  const lines = rows.map((cells, i) => {
    const all = cells.map((text, c) => cell(text, i + 1, c))
    return apart
      ? all.map((c) => `<row r="${i + 1}">${c}</row>`).join('')
      : `<row r="${i + 1}">${all.join('')}</row>`
  })
  return sheetFile(
    lines.join(''),
    `<sst xmlns="${MAIN}">${strings.map((s) => `<si><t>${esc(s)}</t></si>`).join('')}</sst>`,
  )
}

const MAIN = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main'
const LINKS = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships'

/** `lines`: các thẻ `row` viết tay. */
export const sheetFile = (lines: string, strings = `<sst xmlns="${MAIN}"/>`) =>
  zipOf({
    'xl/workbook.xml': `<workbook xmlns="${MAIN}" xmlns:r="${LINKS}"><sheets><sheet name="an" sheetId="1" state="hidden" r:id="rId1"/><sheet name="orders" sheetId="2" r:id="rId2"/></sheets></workbook>`,
    'xl/_rels/workbook.xml.rels': `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Target="worksheets/sheet2.xml"/></Relationships>`,
    'xl/sharedStrings.xml': strings,
    'xl/worksheets/sheet1.xml': `<worksheet xmlns="${MAIN}"><sheetData/></worksheet>`,
    'xl/worksheets/sheet2.xml': `<worksheet xmlns="${MAIN}"><sheetData>${lines}</sheetData></worksheet>`,
  })

export async function zipOf(files: Record<string, string>): Promise<Uint8Array<ArrayBuffer>> {
  const parts: Uint8Array[] = []
  const index: Uint8Array[] = []
  let at = 0
  for (const [path, text] of Object.entries(files)) {
    const name = new TextEncoder().encode(path)
    const data = await deflate(new TextEncoder().encode(text))
    const local = new DataView(new ArrayBuffer(30))
    local.setUint32(0, 0x04034b50, true)
    local.setUint16(8, 8, true)
    local.setUint32(18, data.length, true)
    local.setUint16(26, name.length, true)
    const entry = new DataView(new ArrayBuffer(46))
    entry.setUint32(0, 0x02014b50, true)
    entry.setUint16(10, 8, true)
    entry.setUint32(20, data.length, true)
    entry.setUint16(28, name.length, true)
    entry.setUint32(42, at, true)
    parts.push(new Uint8Array(local.buffer), name, data)
    index.push(new Uint8Array(entry.buffer), name)
    at += 30 + name.length + data.length
  }
  const end = new DataView(new ArrayBuffer(22))
  end.setUint32(0, 0x06054b50, true)
  end.setUint16(10, Object.keys(files).length, true)
  end.setUint32(16, at, true)
  return join([...parts, ...index, new Uint8Array(end.buffer)])
}

async function deflate(data: Uint8Array<ArrayBuffer>) {
  const stream = new CompressionStream('deflate-raw')
  const writer = stream.writable.getWriter()
  void writer.write(data)
  void writer.close()
  const parts: Uint8Array[] = []
  const reader = stream.readable.getReader()
  for (;;) {
    const { done, value } = await reader.read()
    if (done) return join(parts)
    parts.push(value)
  }
}

function join(parts: Uint8Array[]): Uint8Array<ArrayBuffer> {
  const all = new Uint8Array(parts.reduce((sum, p) => sum + p.length, 0))
  let at = 0
  for (const part of parts) {
    all.set(part, at)
    at += part.length
  }
  return all
}
