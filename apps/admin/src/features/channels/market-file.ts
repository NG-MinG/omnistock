import { cellsOf, MAX_AMOUNT, sameKey, short, tidy } from '@/lib/table'

/** Đọc bảng đơn của sàn. Tên cột và bẫy của từng sàn: docs/specs/CHN-7, "Cấu trúc file". */
export type Market = 'SHOPEE' | 'TIKTOK_SHOP'
export const MARKETS: Market[] = ['SHOPEE', 'TIKTOK_SHOP']
const NAME: Record<Market, string> = { SHOPEE: 'Shopee', TIKTOK_SHOP: 'TikTok Shop' }

export const MOST_ROWS = 2000
export const MOST_ORDERS = 500
const MOST_LINES = 100
const MOST_PIECES = 999
/** Cùng quy tắc với máy chủ. */
const CODE = /^[A-Za-z0-9][A-Za-z0-9._/-]{2,29}$/

export type State = 'SOLD' | 'WAITING' | 'CANCELLED' | 'RETURNED' | 'UNKNOWN'
export type Listing = { sku?: string; name?: string; variant?: string }
export type FileLine = { listing: Listing; quantity: number; amount: number }
export type FileOrder = {
  code: string
  state: State
  /** Trạng thái đúng như trong file. */
  status: string
  /** Sàn đã chuyển đơn sang trạng thái đang vận chuyển hoặc đã giao. */
  handedOver?: boolean
  orderedAt: string | undefined
  voucher: number
  lines: FileLine[]
  /** Vì sao không ghi được đơn này. */
  problem: string | undefined
}

type Field =
  | 'code'
  | 'status'
  | 'orderedAt'
  | 'sku'
  | 'name'
  | 'variant'
  | 'quantity'
  | 'amount'
  | 'substatus'
  | 'back'
  | 'returned'
  | 'productSku'
  | 'list'
  | 'deal'
  | 'before'
  | 'platform'
  | 'after'
  | 'off'
  | 'voucher'

const COLUMNS: Record<Market, Partial<Record<Field, string[]>>> = {
  SHOPEE: {
    code: ['Mã đơn hàng'],
    status: ['Trạng Thái Đơn Hàng'],
    back: ['Trạng thái Trả hàng/Hoàn tiền'],
    orderedAt: ['Ngày đặt hàng'],
    sku: ['SKU phân loại hàng'],
    productSku: ['SKU sản phẩm'],
    name: ['Tên sản phẩm'],
    variant: ['Tên phân loại hàng'],
    quantity: ['Số lượng'],
    returned: ['Returned quantity'],
    list: ['Giá gốc'],
    off: ['Tổng số tiền được người bán trợ giá'],
    deal: ['Giá ưu đãi'],
    voucher: ['Mã giảm giá của Shop'],
  },
  TIKTOK_SHOP: {
    code: ['Order ID'],
    status: ['Order Status'],
    substatus: ['Order Substatus'],
    back: ['Cancelation/Return Type', 'Cancellation/Return Type'],
    orderedAt: ['Created Time'],
    sku: ['Seller SKU'],
    name: ['Product Name'],
    variant: ['Variation'],
    quantity: ['Quantity'],
    returned: ['Sku Quantity of return'],
    before: ['SKU Subtotal Before Discount'],
    platform: ['SKU Platform Discount'],
    off: ['SKU Seller Discount'],
    after: ['SKU Subtotal After Discount'],
  },
}
/** Thiếu các cột này vẫn đọc được, nhưng số có thể sai nên phải nói ra. */
const WATCHED: Record<Market, Field[]> = {
  SHOPEE: ['back', 'voucher'],
  TIKTOK_SHOP: ['back'],
}

/** Cột người dùng chỉ được khi máy không nhận ra. */
export type Pickable = Extract<
  Field,
  'code' | 'status' | 'orderedAt' | 'sku' | 'name' | 'variant' | 'quantity' | 'amount'
>
export type Picks = Partial<Record<Pickable, string>>
export const PICKABLE: Record<Pickable, { label: string; hint?: string }> = {
  code: { label: 'Mã đơn hàng' },
  status: { label: 'Trạng thái đơn' },
  orderedAt: { label: 'Ngày đặt hàng' },
  sku: { label: 'Mã hàng (SKU)' },
  name: { label: 'Tên hàng' },
  variant: { label: 'Phân loại' },
  quantity: { label: 'Số lượng' },
  amount: {
    label: 'Tiền hàng của dòng',
    hint: 'Cả dòng, đã trừ giảm giá của shop, chưa trừ voucher cả đơn và phần sàn trợ giá, không gồm phí giao.',
  },
}
/**
 * Không mời chỉ vào cột có thông tin người mua. Tên cột lạ thì không thể chặn hết, nên đây là lớp
 * phụ; lớp chính là chỉ gửi đi các cột cần dùng. So không dấu, trừ chữ mà bỏ dấu thì trùng chữ khác
 * ("tỉnh" với "tình trạng").
 */
const PERSONAL = /(^|[^\p{L}])(tỉnh|quận|huyện|phường|xã)(?!\p{L})|(^|[^\p{L}])sđt/iu
const PERSONAL_PLAIN =
  /\b(nguoi (mua|nhan|dung)|khach|ho (va )?ten|dien thoai|so dt|sdt|dia chi|thanh pho|ghi chu|tai khoan|e ?mail|buyer|customer|recipient|receiver|contact|user ?name|user|nick ?name|(first|last|full) name|phone|mobile|tel|address|province|district|city|ward|street|zip ?(code)?|postal|note|message)\b/
const isPersonal = (header: string) => PERSONAL.test(header) || PERSONAL_PLAIN.test(plain(header))

export type Table = {
  market: Market
  headers: string[]
  rows: { line: number; cells: string[] }[]
  /** Bảng chép từ Excel: số dài có thể đã mất chữ số cuối. */
  pasted: boolean
}
export type Asked = { missing: Pickable[]; choices: string[] }
export type MarketFile = {
  orders: FileOrder[]
  /** Các dòng không có mã đơn nên không biết của đơn nào. */
  stray: number[]
  /** Cột đáng ra phải có, nên người dùng cần kiểm lại số. */
  absent: string[]
  /** Cột đang lấy theo người dùng chỉ, để thấy ngay khi lần chỉ trước bị nhầm. */
  picked: string[]
}

const has = (headers: string[], names: string[]) =>
  names.some((n) => headers.some((h) => sameKey(h) === sameKey(n)))
const known = (headers: string[], market: Market) =>
  Object.values(COLUMNS[market]).filter((names) => has(headers, names)).length

/** Bảng dán, tệp CSV: chữ thành ô. */
export const rowsOfText = (text: string) => cellsOf(text)

/** Tìm hàng tiêu đề. Trả một câu nếu cả bảng không dùng được. */
export function tableOf(rows: string[][], market: Market, pasted = false): Table | string {
  const filled = rows
    .map((cells, i) => ({ line: i + 1, cells: cells.map((c) => tidy(c).replace(/^'/, '')) }))
    .filter((r) => r.cells.some(Boolean))
  const first = filled[0]
  if (!first) return 'Tệp trống, chưa có dòng nào.'
  const other = MARKETS.find((m) => m !== market) as Market
  // Vài bản xuất có dòng tên báo cáo ở trên hàng tiêu đề.
  const best = filled
    .slice(0, 10)
    .map((r) => ({ r, own: known(r.cells, market), others: known(r.cells, other) }))
    .reduce((a, b) => (Math.max(b.own, b.others) > Math.max(a.own, a.others) ? b : a))
  if (best.others > best.own && best.others >= 4) {
    return `Đây là file của ${NAME[other]}. Chọn lại sàn rồi thử lại.`
  }
  const head = best.own >= 2 ? best.r : first
  // Tên cột không bao giờ là một con số; dòng đơn thì luôn có số lượng, số tiền.
  if (best.own < 2 && first.cells.some((c) => /^\d[\d.,]*$/.test(c))) {
    return 'Không thấy hàng tiêu đề. Chép cả hàng tên cột ở trên cùng rồi thử lại.'
  }
  const body = filled.slice(filled.indexOf(head) + 1)
  if (body.length === 0) return 'File chỉ có hàng tiêu đề, chưa có đơn nào.'
  if (body.length > MOST_ROWS) {
    return `File có ${body.length} dòng. Mỗi lần nhập tối đa ${MOST_ROWS} dòng: chọn khoảng ngày ngắn hơn rồi xuất lại.`
  }
  return { market, headers: head.cells, rows: body, pasted }
}

/** Vị trí từng cột: tên đúng từng chữ, rồi tới tên khác hoa thường, rồi tới cột người dùng đã chỉ. */
function placesOf(table: Table, picks: Picks): Map<Field, number> {
  const { headers, market } = table
  const places = new Map<Field, number>()
  for (const [field, names] of Object.entries(COLUMNS[market]) as [Field, string[]][]) {
    for (const name of names) {
      const exact = headers.indexOf(name)
      const at = exact >= 0 ? exact : headers.findIndex((h) => sameKey(h) === sameKey(name))
      if (at >= 0 && !places.has(field)) places.set(field, at)
    }
  }
  // Chỉ dùng cột đã chỉ cho chỗ máy không nhận ra: lần chỉ nhầm trước đây không được đè cột đúng.
  const priced = isPriced(table, places)
  for (const [field, name] of Object.entries(picks) as [Pickable, string][]) {
    const at = headers.indexOf(name)
    if (at < 0 || isPersonal(name) || places.has(field)) continue
    if (field !== 'amount' || !priced) places.set(field, at)
  }
  return places
}

/** Các cột của sàn đã đủ để tính tiền dòng. */
function isPriced(table: Table, places: Map<Field, number>): boolean {
  const all = (...fields: Field[]) => fields.every((f) => places.has(f))
  if (table.market !== 'SHOPEE') return all('before', 'off')
  // Shopee có cột giá ưu đãi nhưng thường để trống cả cột.
  const deal = places.get('deal') ?? -1
  return all('list', 'off') || table.rows.some((r) => r.cells[deal])
}

/** Cột người dùng phải chỉ thêm, hoặc `null` khi đã đủ. */
export function askedOf(table: Table, picks: Picks): Asked | null {
  const places = placesOf(table, picks)
  const lacks = (f: Field) => !places.has(f)
  const missing: Pickable[] = (['code', 'status', 'orderedAt', 'quantity'] as const).filter(lacks)
  if (lacks('sku') && lacks('name')) {
    missing.push(...(['sku', 'name', 'variant'] as const).filter(lacks))
  }
  if (!isPriced(table, places) && lacks('amount')) missing.push('amount')
  return missing.length === 0
    ? null
    : { missing, choices: [...new Set(table.headers.filter((h) => h && !isPersonal(h)))] }
}

/** Gộp các dòng thành đơn. Chỉ giữ các cột cần dùng; thông tin người mua bị bỏ ở đây. */
export function ordersOf(table: Table, picks: Picks): MarketFile | string {
  const places = placesOf(table, picks)
  const cell = (row: { cells: string[] }, field: Field) => row.cells[places.get(field) ?? -1] ?? ''
  const rows = table.rows.filter(
    // TikTok Shop chèn một dòng giải thích ngay dưới tiêu đề: "Platform unique order ID."
    (r, i) => !(i === 0 && /[a-z] [a-z]/i.test(cell(r, 'code')) && !/\d/.test(cell(r, 'quantity'))),
  )
  if (rows.length === 0) return 'File chỉ có hàng tiêu đề, chưa có đơn nào.'
  const dayFirst = readsDayFirst(rows.map((r) => cell(r, 'orderedAt')))
  const stray: number[] = []
  const groups = new Map<string, { line: number; cells: string[] }[]>()
  const broken = new Set<string>()
  let last = ''
  for (const row of rows) {
    const code = cell(row, 'code').toUpperCase()
    if (!code) {
      // Có thể là phần tiếp của đơn ngay trên, nên đơn đó cũng không chắc đủ hàng.
      stray.push(row.line)
      if (last) broken.add(last)
      continue
    }
    last = code
    groups.set(code, [...(groups.get(code) ?? []), row])
  }
  if (groups.size > MOST_ORDERS) {
    return `File có ${groups.size} đơn. Mỗi lần nhập tối đa ${MOST_ORDERS} đơn: chọn khoảng ngày ngắn hơn rồi xuất lại.`
  }
  const orders = [...groups].map(([code, own]): FileOrder => {
    const problems = [codeProblem(code, table.pasted)]
    if (broken.has(code)) problems.push('Dòng ngay dưới đơn này không có mã đơn')
    if (own.length > MOST_LINES) problems.push(`Đơn có hơn ${MOST_LINES} dòng hàng`)
    const texts = [...new Set(own.map((r) => cell(r, 'status')))]
    const states = [
      ...new Set(
        own.map((r) =>
          stateOf(cell(r, 'status'), cell(r, 'substatus'), cell(r, 'back'), cell(r, 'returned')),
        ),
      ),
    ]
    const orderedAt = instantOf(cell(own[0] as (typeof own)[0], 'orderedAt'), dayFirst)
    if (!orderedAt) problems.push('Không đọc được ngày đặt')
    const voucher = voucherOf(own.map((r) => cell(r, 'voucher')))
    if (typeof voucher === 'string') problems.push(voucher)
    const lines: FileLine[] = []
    for (const row of own) {
      const line = lineOf((f) => cell(row, f), places)
      if (typeof line === 'string') problems.push(`Dòng ${row.line}: ${line}`)
      else lines.push(line)
    }
    return {
      code,
      // Một dòng có trả hàng thì cả đơn phải xem lại.
      state: states.includes('RETURNED')
        ? 'RETURNED'
        : states.length === 1
          ? (states[0] as State)
          : 'UNKNOWN',
      status: texts.join(', '),
      handedOver: texts.length > 0 && texts.every(isHandedOver),
      orderedAt,
      voucher: typeof voucher === 'number' ? voucher : 0,
      lines,
      problem: problems.find(Boolean),
    }
  })
  return {
    orders,
    stray,
    absent: WATCHED[table.market]
      .filter((f) => !places.has(f))
      .map((f) => COLUMNS[table.market][f]?.[0] ?? f),
    picked: [...places]
      .filter(([f, at]) => f in PICKABLE && picks[f as Pickable] === table.headers[at])
      .filter(([f]) => !placesOf(table, {}).has(f))
      .map(([, at]) => table.headers[at] ?? ''),
  }
}

function isHandedOver(status: string): boolean {
  const value = plain(status)
  return [
    'dang giao',
    'dang giao hang',
    'dang van chuyen',
    'da van chuyen',
    'da giao',
    'da giao hang',
    'hoan thanh',
    'da hoan thanh',
    'hoan tat',
    'da hoan tat',
    'shipped',
    'in transit',
    'delivered',
    'completed',
  ].includes(value)
}

const LOST =
  'Excel đã làm mất các số cuối của mã đơn. Chọn thẳng tệp tải từ sàn, đừng mở và lưu lại bằng Excel'

function codeProblem(code: string, pasted: boolean): string | undefined {
  if (/^\d([.,]\d+)?E\+?\d+$/.test(code)) return LOST
  if (pasted && /^\d{13,}000$/.test(code)) return LOST
  return CODE.test(code) ? undefined : `Mã đơn “${short(code)}” không đúng dạng`
}

function lineOf(read: (field: Field) => string, places: Map<Field, number>): FileLine | string {
  const quantity = /^\d{1,3}([.,]0{1,2})?$/.test(read('quantity'))
    ? Number.parseInt(read('quantity'), 10)
    : 0
  if (quantity < 1 || quantity > MOST_PIECES)
    return `Số lượng “${short(read('quantity'))}” không đúng`
  const amount = amountOf(read, places, quantity)
  if (typeof amount === 'string') return amount
  const listing = listingOf(read, places)
  return typeof listing === 'string' ? listing : { listing, quantity, amount }
}

function listingOf(read: (field: Field) => string, places: Map<Field, number>): Listing | string {
  const [name, variant] = [read('name'), read('variant')]
  // Mã của cả sản phẩm dùng chung cho mọi phân loại, nên chỉ dùng khi hàng không có phân loại.
  const sku = read('sku') || (variant ? '' : read('productSku'))
  if (!sku && !name) return 'Không có mã hàng, tên hàng'
  if (!sku && !places.has('variant')) return 'Hàng không có mã, mà file thiếu cột phân loại'
  if (sku.length > 100) return 'Mã hàng dài quá 100 chữ'
  if (!sku && (name.length > 300 || variant.length > 150)) return 'Tên hàng quá dài'
  return {
    ...(sku && { sku }),
    ...(name && { name: name.slice(0, 300) }),
    ...(variant && { variant: variant.slice(0, 150) }),
  }
}

/** Tiền cả dòng sau giảm giá của shop, trước phần sàn tài trợ (quy tắc 16). */
function amountOf(
  read: (field: Field) => string,
  places: Map<Field, number>,
  quantity: number,
): number | string {
  const bad: string[] = []
  const money = (field: Field) => {
    const amount = vndOf(read(field))
    if (amount === undefined) bad.push(read(field))
    return amount ?? null
  }
  let amount: number | null
  let checked: number | null = null
  if (places.has('amount')) amount = money('amount')
  else if (places.has('before')) {
    const [before, off, platform, after] = [
      money('before'),
      money('off'),
      money('platform'),
      money('after'),
    ]
    amount = before === null ? null : before - (off ?? 0)
    if (after !== null && places.has('platform')) checked = after + (platform ?? 0)
  } else {
    const [list, off, deal] = [money('list'), money('off'), money('deal')]
    const dealt = deal === null ? null : deal * quantity
    const usual = list === null || !places.has('off') ? null : list * quantity - (off ?? 0)
    amount = usual ?? dealt
    checked = dealt
  }
  if (bad.length > 0) return `Không đọc được số tiền “${short(bad[0] ?? '')}”`
  if (amount === null) return 'Không có tiền hàng'
  if (amount < 0) return 'Tiền giảm nhiều hơn tiền hàng'
  if (amount > MAX_AMOUNT) return 'Số tiền quá lớn'
  if (checked !== null && checked !== amount) return 'Các cột tiền trong file không khớp nhau'
  return amount
}

/** Voucher của cả đơn lặp lại ở mọi dòng, chỉ tính một lần. */
function voucherOf(texts: string[]): number | string {
  const amounts = new Set(texts.filter(Boolean).map(vndOf))
  if (amounts.has(undefined)) return 'Không đọc được voucher của shop'
  if (amounts.size > 1) return 'Voucher của shop khác nhau giữa các dòng'
  return [...amounts][0] ?? 0
}

/**
 * "150000", "150.000", "VND 150,000", "150000.00". Trống là `null`, không đọc được là `undefined`.
 * Số lẻ, số âm không đoán.
 */
export function vndOf(text: string): number | null | undefined {
  const plain = text.replace(/₫|đ|vnd|\s/giu, '')
  if (!plain || plain === '-') return null
  const whole = /^(\d+|[1-9]\d{0,2}(\.\d{3})+|[1-9]\d{0,2}(,\d{3})+)$/.exec(plain)
  const zeros =
    /^(\d+|[1-9]\d{0,2}(?:,\d{3})+)\.0{1,2}$|^(\d+|[1-9]\d{0,2}(?:\.\d{3})+),0{1,2}$/.exec(plain)
  const digits = whole ? plain : (zeros?.[1] ?? zeros?.[2])
  return digits === undefined ? undefined : Number(digits.replace(/\D/g, ''))
}

const SLASHED =
  /^(\d{1,2})[/-](\d{1,2})[/-](\d{4})(?:[ ,T]+(\d{1,2}):(\d{2})(?::(\d{2}))?\s*(AM|PM|SA|CH)?)?$/i
const ISO = /^(\d{4})[-/](\d{1,2})[-/](\d{1,2})(?:[ T]+(\d{1,2}):(\d{2})(?::(\d{2}))?)?/

/**
 * "12/01/2026" đọc được hai cách, nên xét cả cột. Có ngày nào chỉ đọc được một cách thì cả cột theo
 * cách đó; không có thì theo kiểu Việt Nam, trừ khi giờ viết AM, PM. `null`: cột lẫn hai kiểu.
 */
export function readsDayFirst(texts: string[]): boolean | null {
  const dates = texts.map((t) => SLASHED.exec(t)).filter((m) => m !== null)
  const day = dates.some((m) => Number(m[1]) > 12)
  const month = dates.some((m) => Number(m[2]) > 12)
  if (day && month) return null
  return day || (!month && !dates.some((m) => /[AP]M/i.test(m[7] ?? '')))
}

/** Giờ trong file là giờ Việt Nam. */
export function instantOf(text: string, dayFirst: boolean | null): string | undefined {
  // Ô ngày của Excel là số ngày tính từ 30/12/1899.
  if (/^[45]\d{4}(\.\d+)?$/.test(text)) {
    const local = Math.round((Number(text) - 25_569) * 86_400) * 1000
    return new Date(local - 7 * 3_600_000).toISOString()
  }
  const iso = ISO.exec(text)
  const slashed = iso ? null : SLASHED.exec(text)
  if (!iso && (!slashed || dayFirst === null)) return undefined
  const [year, month, day, hour, minute, second] = (
    iso
      ? iso.slice(1, 7)
      : [
          slashed?.[3],
          slashed?.[dayFirst ? 2 : 1],
          slashed?.[dayFirst ? 1 : 2],
          ...(slashed?.slice(4, 7) ?? []),
        ]
  ).map((n) => Number(n ?? 0)) as [number, number, number, number, number, number]
  const half = slashed?.[7]?.toUpperCase()
  const clock = !half ? hour : (hour % 12) + (half === 'PM' || half === 'CH' ? 12 : 0)
  const at = new Date(Date.UTC(year, month - 1, day, clock, minute, second))
  // 31/02 bị JavaScript đẩy sang tháng sau.
  if (at.getUTCMonth() !== month - 1 || at.getUTCDate() !== day || clock > 23) return undefined
  return new Date(at.getTime() - 7 * 3_600_000).toISOString()
}

const plain = (text: string) =>
  text
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/đ/gi, 'd')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()

/** Chỉ nhận đúng những chữ này. Chữ lạ thì để người dùng xem, không đoán. */
const WORDS: Record<Exclude<State, 'UNKNOWN'>, string[]> = {
  SOLD: [
    'da xac nhan',
    'cho lay hang',
    'dang giao',
    'dang giao hang',
    'dang van chuyen',
    'da van chuyen',
    'dang trung chuyen',
    'da giao',
    'da giao hang',
    'hoan thanh',
    'da hoan thanh',
    'hoan tat',
    'da hoan tat',
    'to ship',
    'awaiting shipment',
    'awaiting collection',
    'shipped',
    'in transit',
    'delivered',
    'completed',
  ],
  WAITING: ['chua thanh toan', 'cho thanh toan', 'cho xac nhan', 'unpaid', 'on hold'],
  CANCELLED: ['da huy', 'cancelled', 'canceled'],
  RETURNED: ['tra hang hoan tien', 'tra hang', 'hoan tien', 'da hoan tien', 'returned', 'refunded'],
}
/** Shopee ghi cả câu, có nhắc "Trả hàng/Hoàn tiền", nhưng là đơn đã giao. */
const RECEIVED = 'nguoi mua xac nhan da nhan duoc hang'

function wordState(text: string): State {
  const words = plain(text)
  if (words.startsWith(RECEIVED)) return 'SOLD'
  const found = Object.entries(WORDS).find(([, list]) => list.includes(words))
  return (found?.[0] as State | undefined) ?? 'UNKNOWN'
}

export function stateOf(status: string, substatus = '', back = '', returned = ''): State {
  const main = wordState(status)
  if (main === 'CANCELLED' || main === 'UNKNOWN') return main
  const sub = plain(substatus) ? wordState(substatus) : main
  if (sub === 'RETURNED') return sub
  if (sub === 'CANCELLED' || sub === 'UNKNOWN') return 'UNKNOWN'
  const asked = plain(back)
  // Yêu cầu trả hàng bị từ chối hoặc khách đã rút lại thì đơn vẫn là đã bán.
  const dropped =
    /^(khong|khong co|none|n a)?$/.test(asked) ||
    /tu choi|reject|(huy|rut lai) yeu cau|yeu cau (da |bi )*huy/.test(asked)
  if (!dropped) {
    return /tra hang|hoan tien|chap thuan yeu cau|return|refund/.test(asked)
      ? 'RETURNED'
      : 'UNKNOWN'
  }
  if (/^[1-9]/.test(returned)) return 'RETURNED'
  return main === 'SOLD' && sub === 'WAITING' ? 'WAITING' : main
}
