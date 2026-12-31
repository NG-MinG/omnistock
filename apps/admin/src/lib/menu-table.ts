import type { Menu } from '@/api/generated/api'
import { formatVnd } from '@/lib/format'
import { MEASURES, type Measure } from '@/lib/measure'
import { type Left, sameKey, short, tableOf, tidy } from '@/lib/table'

export const COLUMNS = [
  'Nhóm',
  'Tên',
  'Giá',
  'Mô tả',
  'Đơn vị',
  'Mã vạch',
  'Kiểu bán',
  'Giá sỉ',
  'Bảo hành',
] as const
const MAX_PRICE = 1_000_000_000
const LIMITS = { group: 100, name: 200, description: 500, unit: 20 }

const MAX_TIERS = 5
const MAX_WARRANTY = 120

const ORDER = [
  'group',
  'name',
  'price',
  'description',
  'unit',
  'barcode',
  'kind',
  'tiers',
  'warranty',
] as const
type Field = (typeof ORDER)[number]
const HEADINGS: Record<string, Field> = {
  nhóm: 'group',
  'nhóm món': 'group',
  'danh mục': 'group',
  tên: 'name',
  'tên món': 'name',
  'tên hàng': 'name',
  món: 'name',
  giá: 'price',
  'giá bán': 'price',
  'đơn giá': 'price',
  'mô tả': 'description',
  'đơn vị': 'unit',
  đvt: 'unit',
  'mã vạch': 'barcode',
  'kiểu bán': 'kind',
  'giá sỉ': 'tiers',
  'bảo hành': 'warranty',
  'bảo hành (tháng)': 'warranty',
}

const KINDS: Record<string, 'service' | 'weighed'> = {
  'dịch vụ': 'service',
  cân: 'weighed',
  'theo cân': 'weighed',
  'bán theo cân': 'weighed',
  đo: 'weighed',
}
const WEIGHED: Record<string, Measure> = {
  '': 'KILOGRAM',
  kg: 'KILOGRAM',
  ký: 'KILOGRAM',
  kí: 'KILOGRAM',
  m: 'METER',
  mét: 'METER',
  lít: 'LITER',
  l: 'LITER',
}

type Tier = { from: number; price: number }
type Goods = {
  unit: string
  barcodes: string[]
  service?: true
  tiers?: Tier[]
  /** Có thì phải ghi serial khi bán. */
  warrantyMonths?: number
}

export type NewItem = {
  /** Số dòng trong bảng người dùng dán, tính cả dòng tiêu đề. */
  line: number
  group: string
  name: string
  price: number
  description: string
  goods: Goods | null
  /** Có thì giá là giá một kg, mét, lít. */
  measure?: Measure
}
export type Plan = {
  items: NewItem[]
  /** Nhóm chưa có trong thực đơn, theo thứ tự xuất hiện. */
  newGroups: string[]
  skipped: Left[]
  wrong: Left[]
  /** Giá thấp tới mức có thể đã gõ thiếu ba số 0. */
  cheap: number
}

/** "45.000đ", "45,000", "45k" -> 45000. Số lẻ, số âm và chữ -> null, không đoán. */
export function priceOf(text: string): number | null {
  const plain = text
    .toLowerCase()
    .replace(/\s/g, '')
    .replace(/(₫|đ|vnd|vnđ)$/, '')
  const thousand = plain.endsWith('k')
  const digits = thousand ? plain.slice(0, -1) : plain
  if (!/^(\d+|\d{1,3}(\.\d{3})+|\d{1,3}(,\d{3})+)$/.test(digits)) return null
  const amount = Number(digits.replace(/\D/g, '')) * (thousand ? 1000 : 1)
  return amount <= MAX_PRICE ? amount : null
}

/** "10: 45000; 50: 42k" -> các mức giá sỉ, hoặc lý do không nhận. Quy tắc như phiếu sửa món. */
function tiersOf(text: string, price: number): Tier[] | string {
  const tiers: Tier[] = []
  for (const part of text.split(/[;|]/).filter((p) => p.trim())) {
    const [, from, each] = part.match(/^\s*(\d{1,5})\s*[:=]\s*(\S.*)$/) ?? []
    const amount = priceOf(each ?? '')
    if (!from || amount === null) {
      return `Không đọc được giá sỉ “${short(tidy(part))}”. Viết như 10: 45000; 50: 42000`
    }
    tiers.push({ from: Number(from), price: amount })
  }
  if (tiers.length > MAX_TIERS) return `Giá sỉ tối đa ${MAX_TIERS} mức`
  let before: Tier = { from: 1, price }
  for (const tier of tiers) {
    if (tier.from <= before.from) return 'Giá sỉ: số lượng phải tăng dần, từ 2 trở lên'
    if (tier.price >= before.price) return 'Giá sỉ phải thấp hơn giá bán và giảm dần'
    before = tier
  }
  return tiers
}

type Sold = { goods: Goods | null; measure?: Measure }
type Cells = Record<'unit' | 'barcode' | 'kind' | 'tiers' | 'warranty', string>

/** Bán kiểu gì: món nấu, hàng, dịch vụ hay theo cân. Trả lý do nếu các ô không khớp nhau. */
function soldAs(cells: Cells, price: number, retail: boolean): Sold | string {
  const kind = cells.kind ? KINDS[sameKey(cells.kind)] : undefined
  if (cells.kind && !kind) {
    return `Không hiểu kiểu bán “${short(cells.kind)}”. Để trống, hoặc ghi: dịch vụ, cân`
  }
  const barcodes = cells.barcode ? [cells.barcode] : []
  if (kind === 'weighed') {
    const measure = WEIGHED[sameKey(cells.unit)]
    if (!measure) return 'Hàng bán theo cân cần Đơn vị là kg, m hoặc lít'
    if (cells.tiers || cells.warranty) return 'Hàng bán theo cân không có giá sỉ, bảo hành'
    return { goods: { unit: MEASURES[measure].unit, barcodes }, measure }
  }
  const unit = cells.unit || (kind === 'service' ? 'lần' : retail ? 'cái' : '')
  if (!unit) {
    const missing = cells.barcode
      ? 'mã vạch'
      : cells.tiers
        ? 'giá sỉ'
        : cells.warranty && 'bảo hành'
    return missing ? `Hàng có ${missing} cần thêm Đơn vị` : { goods: null }
  }
  const tiers = tiersOf(cells.tiers, price)
  if (typeof tiers === 'string') return tiers
  const months = /^(\d{1,3})( tháng)?$/i.exec(cells.warranty)?.[1]
  if (cells.warranty && (!months || Number(months) > MAX_WARRANTY)) {
    return `Bảo hành ghi số tháng, từ 0 đến ${MAX_WARRANTY}`
  }
  if (months && kind === 'service') return 'Dịch vụ không ghi serial, bỏ trống Bảo hành'
  return {
    goods: {
      unit,
      barcodes,
      ...(kind === 'service' && { service: true }),
      ...(tiers.length > 0 && { tiers }),
      ...(months && { warrantyMonths: Number(months) }),
    },
  }
}

/** Đọc bảng và so với thực đơn đang có. Trả một câu nếu cả bảng không dùng được. */
export function planOf(text: string, menu: Menu, retail = false): Plan | string {
  const table = tableOf(text, {
    headings: HEADINGS,
    order: ORDER,
    labels: COLUMNS,
    required: ['group', 'name', 'price'],
    things: 'món',
  })
  if (typeof table === 'string') return table
  const { fields, body } = table

  const known = new Map([...menu.items, ...menu.products].map((i) => [sameKey(i.name), i]))
  const groups = new Map(menu.categories.map((c) => [sameKey(c.name), c.name]))
  const codes = new Set(menu.items.flatMap((i) => i.goods?.barcodes ?? []))
  const seen = new Map<string, number>()
  const plan: Plan = { items: [], newGroups: [], skipped: [], wrong: [], cheap: 0 }
  let above = ''
  for (const { line, cells } of body) {
    const at = (field: Field) => tidy(cells[fields.indexOf(field)] ?? '')
    const group = at('group') || above
    above = group
    const name = at('name')
    const row = { group, name, description: at('description'), unit: at('unit') }
    const price = priceOf(at('price'))
    const barcode = at('barcode')
    const wrong = (why: string) => plan.wrong.push({ line, name, why })

    const long = (Object.keys(LIMITS) as (keyof typeof LIMITS)[]).find(
      (f) => row[f].length > LIMITS[f],
    )
    if (!name) wrong('Thiếu tên')
    else if (!group) wrong('Thiếu nhóm')
    else if (long) wrong(`${COLUMNS[ORDER.indexOf(long)]} dài quá ${LIMITS[long]} ký tự`)
    else if (known.has(sameKey(name))) {
      const now = known.get(sameKey(name))
      const other = now && 'price' in now && price !== null && now.price !== price
      plan.skipped.push({
        line,
        name,
        why: other ? `Đã có, giữ giá ${formatVnd(now.price)}` : 'Đã có',
      })
    } else if (seen.has(sameKey(name))) {
      plan.skipped.push({ line, name, why: `Trùng dòng ${seen.get(sameKey(name))}` })
    } else if (!at('price')) wrong('Thiếu giá')
    else if (price === null) wrong(`Không đọc được giá “${short(at('price'))}”`)
    else if (/^\d+([.,]\d+)?e\+?\d+$/i.test(barcode)) {
      wrong('Excel đã rút gọn mã vạch. Đổi cột đó sang kiểu Text rồi chép lại')
    } else if (barcode && !/^[!-~]{3,48}$/.test(barcode)) {
      wrong('Mã vạch cần 3 đến 48 chữ số, chữ cái không dấu')
    } else if (barcode && codes.has(barcode)) wrong('Mã vạch đã dùng cho hàng khác')
    else {
      const sold = soldAs(
        {
          unit: row.unit,
          barcode,
          kind: at('kind'),
          tiers: at('tiers'),
          warranty: at('warranty'),
        },
        price,
        retail,
      )
      if (typeof sold === 'string') {
        wrong(sold)
        continue
      }
      seen.set(sameKey(name), line)
      if (barcode) codes.add(barcode)
      if (!groups.has(sameKey(group))) {
        groups.set(sameKey(group), group)
        plan.newGroups.push(group)
      }
      if (price > 0 && price < 1000) plan.cheap++
      plan.items.push({
        line,
        group: groups.get(sameKey(group)) ?? group,
        name,
        price,
        description: row.description,
        ...sold,
      })
    }
  }
  return plan
}

export const SAMPLE = [
  [...COLUMNS],
  ['Món chính', 'Phở bò', '50000', 'Bò tái, nạm', '', ''],
  ['Món chính', 'Bún chả', '45000', '', '', ''],
  ['Cà phê', 'Cà phê sữa đá', '25000', '', '', ''],
  ['Đồ uống', 'Nước suối', '10000', '', 'chai', '', '', '24: 8000', ''],
]
export const RETAIL_SAMPLE = [
  [...COLUMNS],
  ['Áo', 'Áo thun trắng cỡ M', '159000', 'Cotton', 'cái', '8938505970012', '', '', ''],
  ['Phụ kiện', 'Tất cổ ngắn', '25000', '', 'đôi', '', '', '10: 22000; 50: 20000', ''],
  ['Điện máy', 'Quạt bàn', '450000', '', 'cái', '', '', '', '12'],
  ['Trái cây', 'Cam sành', '45000', '', 'kg', '', 'cân', '', ''],
  ['Dịch vụ', 'Giao tận nhà', '30000', '', 'lần', '', 'dịch vụ', '', ''],
]
