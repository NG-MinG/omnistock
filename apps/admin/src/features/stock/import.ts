import type { StockLevelView } from '@/api/generated/api'
import { parseDay } from '@/lib/expiry'
import { formatQuantity, MAX_QUANTITY, parseQuantity } from '@/lib/quantity'
import { type Left, MAX_AMOUNT, moneyOf, sameKey, short, tableOf, tidy } from '@/lib/table'

export const COLUMNS = [
  'Tên',
  'Đơn vị',
  'Tồn',
  'Nhắc khi còn dưới',
  'Giá vốn',
  'Hạn dùng',
  'Số lô',
] as const

type Field = 'name' | 'unit' | 'onHand' | 'lowAt' | 'cost' | 'expiresOn' | 'lot'
const ORDER: Field[] = ['name', 'unit', 'onHand', 'lowAt', 'cost', 'expiresOn', 'lot']
const HEADINGS: Record<string, Field> = {
  tên: 'name',
  'tên hàng': 'name',
  'tên nguyên liệu': 'name',
  'nguyên liệu': 'name',
  'mặt hàng': 'name',
  'đơn vị': 'unit',
  'đơn vị tính': 'unit',
  đvt: 'unit',
  tồn: 'onHand',
  'tồn kho': 'onHand',
  'tồn đầu': 'onHand',
  'tồn đầu kỳ': 'onHand',
  'số lượng': 'onHand',
  sl: 'onHand',
  'nhắc khi còn dưới': 'lowAt',
  'mức nhắc': 'lowAt',
  'tồn tối thiểu': 'lowAt',
  'giá vốn': 'cost',
  'giá nhập': 'cost',
  'đơn giá': 'cost',
  'hạn dùng': 'expiresOn',
  'hạn sử dụng': 'expiresOn',
  hsd: 'expiresOn',
  'ngày hết hạn': 'expiresOn',
  'số lô': 'lot',
  lô: 'lot',
}
/** Sổ giữ gam và mililít. Đơn vị không có ở đây là hàng đếm. */
const MEASURES: Record<string, { unit: string; factor: number }> = {
  kg: { unit: 'g', factor: 1000 },
  g: { unit: 'g', factor: 1 },
  gam: { unit: 'g', factor: 1 },
  gram: { unit: 'g', factor: 1 },
  lít: { unit: 'ml', factor: 1000 },
  lit: { unit: 'ml', factor: 1000 },
  l: { unit: 'ml', factor: 1000 },
  ml: { unit: 'ml', factor: 1 },
}

export type Opening = {
  /** Số dòng trong bảng người dùng dán, tính cả dòng tiêu đề. */
  line: number
  name: string
  unit: string
  /** Tồn đầu kỳ và mức nhắc, theo đơn vị nhỏ nhất. */
  quantity: number
  lowAt: number
  /** Giá trị cả số tồn này, bằng đồng; trống là chưa biết giá vốn. */
  worth: number | null
  /** Ngày cuối còn dùng được, dạng 2027-03-31. */
  expiresOn: string | null
  /** Số lô nhà sản xuất, chỉ có khi có hạn dùng. */
  lot: string | null
  /** Mặt hàng đã có, chỉ ghi thêm tồn; trống là phải tạo mới. */
  existingId: string | null
}
export type Plan = { items: Opening[]; skipped: Left[]; wrong: Left[] }

/** Số đọc được, hoặc lý do không đọc được. Không đoán: sai một dấu là lệch một nghìn lần. */
export function amountOf(text: string, factor: number): number | string {
  const plain = text.replace(/\s/g, '')
  if (!plain) return 0
  const grouped = /^[1-9]\d{0,2}([.,]\d{3})+$/.test(plain)
  if (grouped && factor > 1) {
    return `Không rõ “${short(plain)}” là số lẻ hay hàng nghìn. Viết 1250 hoặc 1,25`
  }
  const value = parseQuantity(grouped ? plain.replace(/\D/g, '') : plain, factor)
  if (value !== null) return value
  if (Number(plain.replace(/\D/g, '')) * factor > MAX_QUANTITY) return 'Số quá lớn'
  return `Không đọc được số “${short(plain)}”`
}

/** Giá trị số tồn, từ giá của một đơn vị như người dùng ghi; hoặc lý do không tính được. */
function worthOf(text: string, quantity: number, factor: number): number | null | string {
  const price = moneyOf(text)
  if (typeof price === 'string') return price
  if (price === 0 || quantity === 0) return null
  const worth = Math.round((price * quantity) / factor)
  return worth <= MAX_AMOUNT ? worth : 'Số tiền quá lớn'
}

/** Ngày trước tháng sau, hoặc 2027-03-31 như máy tính hay xuất; hay lý do không đọc được. */
function dayOf(text: string): { day: string | null } | string {
  if (!text) return { day: null }
  const day = parseDay(/^\d{4}-/.test(text) ? text.split('-').reverse().join('/') : text)
  if (!day) return `Không đọc được ngày “${short(text)}”. Viết ngày trước: 31/03/2027`
  return day >= '2000' && day < '2101' ? { day } : 'Năm phải từ 2000 tới 2100'
}

/** Đọc bảng và so với kho đang có. Trả một câu nếu cả bảng không dùng được. */
export function planOf(text: string, stock: StockLevelView[]): Plan | string {
  const table = tableOf(text, {
    headings: HEADINGS,
    order: ORDER,
    labels: COLUMNS,
    required: ['name', 'unit', 'onHand'],
    things: 'nguyên liệu',
  })
  if (typeof table === 'string') return table
  const { fields, body } = table

  // Đang dùng ghi đè đang ngừng, vì tên của mục đã ngừng được đặt lại.
  const known = new Map(
    [...stock].sort((a, b) => Number(a.active) - Number(b.active)).map((i) => [sameKey(i.name), i]),
  )
  const seen = new Map<string, number>()
  const plan: Plan = { items: [], skipped: [], wrong: [] }
  for (const { line, cells } of body) {
    const at = (field: Field) => tidy(cells[fields.indexOf(field)] ?? '')
    const name = at('name')
    const wrong = (why: string) => plan.wrong.push({ line, name, why })
    if (!name) {
      wrong('Thiếu tên')
      continue
    }
    if (name.length > 100) {
      wrong('Tên dài quá 100 ký tự')
      continue
    }
    const key = sameKey(name)
    const now = known.get(key)
    const before = seen.get(key)
    if (before) {
      plan.skipped.push({ line, name, why: `Trùng dòng ${before}` })
      continue
    }
    if (now && !now.active) {
      wrong('Đang ngừng dùng. Bật lại ở màn Kho trước')
      continue
    }
    if (now && now.onHand !== 0) {
      const have = now.onHand == null ? '' : ` ${formatQuantity(now.onHand, now.unit)}`
      plan.skipped.push({ line, name, why: `Đang có${have}. Dùng Kiểm kê để sửa` })
      continue
    }
    const said = at('unit')
    if (!said) {
      wrong('Thiếu đơn vị')
      continue
    }
    if (said.length > 20) {
      wrong('Đơn vị dài quá 20 ký tự')
      continue
    }
    const measure =
      now && sameKey(now.unit) === sameKey(said)
        ? { unit: now.unit, factor: 1 }
        : (MEASURES[sameKey(said)] ?? { unit: said, factor: 1 })
    if (now && now.unit !== measure.unit) {
      wrong(`Kho đang tính theo ${now.unit}, không phải ${said}`)
      continue
    }
    const quantity = amountOf(at('onHand'), measure.factor)
    const lowAt = amountOf(at('lowAt'), measure.factor)
    if (typeof quantity === 'string') {
      wrong(quantity)
      continue
    }
    const worth = worthOf(at('cost'), quantity, measure.factor)
    const expiry = dayOf(at('expiresOn'))
    const lot = at('lot') || null
    if (typeof lowAt === 'string') wrong(`Mức nhắc: ${lowAt}`)
    else if (typeof worth === 'string') wrong(`Giá vốn: ${worth}`)
    else if (typeof expiry === 'string') wrong(`Hạn dùng: ${expiry}`)
    else if (lot && !expiry.day) wrong('Có số lô thì phải có hạn dùng')
    else if (lot && lot.length > 40) wrong('Số lô dài quá 40 ký tự')
    else if (expiry.day && now && !now.tracksExpiry) {
      wrong('Mặt hàng chưa bật Theo dõi hạn dùng. Bật ở màn Kho trước')
    } else {
      seen.set(key, line)
      if (now && quantity === 0) plan.skipped.push({ line, name, why: 'Đã có' })
      else {
        plan.items.push({
          line,
          name,
          unit: measure.unit,
          quantity,
          lowAt,
          worth,
          expiresOn: expiry.day,
          lot,
          existingId: now?.id ?? null,
        })
      }
    }
  }
  return plan
}

export const SAMPLE = [
  [...COLUMNS],
  ['Thịt bò', 'kg', '12,5', '2', '250.000', '', ''],
  ['Sữa tươi', 'lít', '20', '5', '32.000', '31/03/2027', 'AB1203'],
  ['Bia lon', 'lon', '240', '48', '', '', ''],
  ['Trứng gà', 'quả', '90', '', '3.200', '', ''],
]
