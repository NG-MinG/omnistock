import type { SupplierDebtView } from '@/api/generated/api'
import { formatVnd } from '@/lib/format'
import { type Left, moneyOf, phoneOf, sameKey, tableOf, tidy } from '@/lib/table'

const COLUMNS = ['Tên', 'Số điện thoại', 'Còn nợ', 'Trả trong (ngày)'] as const

type Field = 'name' | 'phone' | 'debt' | 'term'
const HEADINGS: Record<string, Field> = {
  tên: 'name',
  'nhà cung cấp': 'name',
  'tên nhà cung cấp': 'name',
  ncc: 'name',
  'tên ncc': 'name',
  'số điện thoại': 'phone',
  'điện thoại': 'phone',
  sđt: 'phone',
  'còn nợ': 'debt',
  nợ: 'debt',
  'đang nợ': 'debt',
  'công nợ': 'debt',
  'nợ đầu kỳ': 'debt',
  'phải trả': 'debt',
  'trả trong (ngày)': 'term',
  'trả trong': 'term',
  'số ngày nợ': 'term',
  'số ngày được nợ': 'term',
  'hạn trả': 'term',
}

export type NewSupplier = {
  line: number
  name: string
  phone: string
  debt: number
  termDays: number | null
}
export type Plan = { rows: NewSupplier[]; repeated: Left[]; wrong: Left[] }

/** Vì sao bỏ qua một tên đã có; nói rõ nợ trong bảng chưa được ghi. */
export const takenBecause = (debt: number) =>
  `Đã có tên này${debt > 0 ? `, chưa ghi nợ ${formatVnd(debt)}` : ''}`

/** Đọc bảng nhà cung cấp. Trả một câu nếu cả bảng không dùng được. */
export function planOf(text: string, known: SupplierDebtView[], mayOwe: boolean): Plan | string {
  const table = tableOf(text, {
    headings: HEADINGS,
    order: ['name', 'phone', 'debt', 'term'],
    labels: COLUMNS,
    required: ['name'],
    things: 'nhà cung cấp',
  })
  if (typeof table === 'string') return table
  const { fields, body } = table
  const have = new Set(known.filter((s) => s.active).map((s) => sameKey(s.name)))
  const seen = new Map<string, number>()
  const plan: Plan = { rows: [], repeated: [], wrong: [] }
  for (const { line, cells } of body) {
    const at = (field: Field) => tidy(cells[fields.indexOf(field)] ?? '')
    const name = at('name')
    const wrong = (why: string) => plan.wrong.push({ line, name, why })
    const key = sameKey(name)
    // Số máy bàn, số có máy lẻ vẫn nhận nguyên văn: chỉ để gọi, không dùng để nhận ra ai.
    const phone = phoneOf(at('phone')) ?? at('phone')
    const debt = moneyOf(at('debt'))
    const term = at('term').replace(/\s*ngày$/i, '')
    if (!name) wrong('Thiếu tên')
    else if (name.length > 100) wrong('Tên dài quá 100 ký tự')
    else if (phone.length > 20) wrong('Số điện thoại dài quá 20 ký tự')
    else if (typeof debt === 'string') wrong(`Còn nợ: ${debt}`)
    else if (term && !(/^\d{1,3}$/.test(term) && Number(term) <= 365)) {
      wrong('Trả trong: ghi số ngày, từ 0 đến 365')
    } else if (seen.has(key)) {
      plan.repeated.push({ line, name, why: `Trùng dòng ${seen.get(key)}` })
    } else if (have.has(key)) plan.repeated.push({ line, name, why: takenBecause(debt) })
    else if (debt > 0 && !mayOwe) wrong('Chỉ chủ cửa hàng ghi được nợ cũ')
    else {
      seen.set(key, line)
      plan.rows.push({ line, name, phone, debt, termDays: term ? Number(term) : null })
    }
  }
  return plan
}

export const SAMPLE = [
  [...COLUMNS],
  ['Lò bò cô Hoa', '0903 111 222', '2.500.000', '30'],
  ['Đại lý bia Tư Béo', '0912 345 678', '', ''],
  ['Rau sạch chợ đầu mối', '', '', ''],
]
