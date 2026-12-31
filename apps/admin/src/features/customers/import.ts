import { type Left, moneyOf, phoneOf, short, tableOf, tidy } from '@/lib/table'

export const COLUMNS = ['Tên', 'Số điện thoại', 'Đang nợ', 'Được nợ tối đa'] as const

type Field = 'name' | 'phone' | 'debt' | 'limit'
const ORDER: Field[] = ['name', 'phone', 'debt', 'limit']
const HEADINGS: Record<string, Field> = {
  tên: 'name',
  'tên khách': 'name',
  'tên khách hàng': 'name',
  'khách hàng': 'name',
  'họ tên': 'name',
  'họ và tên': 'name',
  'số điện thoại': 'phone',
  'điện thoại': 'phone',
  sđt: 'phone',
  'đang nợ': 'debt',
  nợ: 'debt',
  'còn nợ': 'debt',
  'công nợ': 'debt',
  'nợ hiện tại': 'debt',
  'được nợ tối đa': 'limit',
  'hạn mức': 'limit',
  'hạn mức nợ': 'limit',
}

export type NewCustomer = {
  line: number
  name: string
  phone: string
  debt: number
  limit: number
}
export type Plan = { customers: NewCustomer[]; repeated: Left[]; wrong: Left[] }

/** Đọc bảng khách. Trả một câu nếu cả bảng không dùng được. */
export function planOf(text: string, mayOwe: boolean): Plan | string {
  const table = tableOf(text, {
    headings: HEADINGS,
    order: ORDER,
    labels: COLUMNS,
    required: ['name', 'phone'],
    things: 'khách',
  })
  if (typeof table === 'string') return table
  const { fields, body } = table
  const seen = new Map<string, number>()
  const plan: Plan = { customers: [], repeated: [], wrong: [] }
  for (const { line, cells } of body) {
    const at = (field: Field) => tidy(cells[fields.indexOf(field)] ?? '')
    const name = at('name')
    const wrong = (why: string) => plan.wrong.push({ line, name, why })
    const phone = phoneOf(at('phone'))
    const debt = moneyOf(at('debt'))
    const limit = moneyOf(at('limit'))
    if (!name) wrong('Thiếu tên')
    else if (name.length > 100) wrong('Tên dài quá 100 ký tự')
    else if (!at('phone')) wrong('Thiếu số điện thoại')
    else if (!phone) wrong(`Số điện thoại chưa đúng: “${short(at('phone'))}”`)
    else if (seen.has(phone)) {
      plan.repeated.push({ line, name, why: `Trùng số với dòng ${seen.get(phone)}` })
    } else if (typeof debt === 'string') wrong(`Đang nợ: ${debt}`)
    else if (typeof limit === 'string') wrong(`Được nợ tối đa: ${limit}`)
    else if (debt > 0 && !mayOwe) wrong('Chỉ chủ cửa hàng ghi được nợ cũ')
    else {
      seen.set(phone, line)
      plan.customers.push({ line, name, phone, debt, limit })
    }
  }
  return plan
}

export const SAMPLE = [
  [...COLUMNS],
  ['Chú Hùng sửa xe', '0901 234 567', '350.000', '500.000'],
  ['Chị Mai văn phòng', '0912 000 111', '', '1.000.000'],
  ['Anh Tuấn', '0987 654 321', '', ''],
]
