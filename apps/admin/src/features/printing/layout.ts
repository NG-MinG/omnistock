import type {
  LayoutBlock,
  LayoutBlockType,
  PrintTemplateView,
  PrintTemplateViewStandardItem,
} from '@/api/generated/api'
import { say } from '@/lib/wording'

export type { LayoutBlock }
export type BlockType = LayoutBlockType

/** Bố cục phiếu (docs/specs/PRN-3). Khối nào bắt buộc, biến nào dùng được thì máy chủ quyết. */
export const BLOCK_NAMES: Record<BlockType, string> = {
  LOGO: 'Logo',
  get SHOP() {
    return say('Tên quán')
  },
  get ADDRESS() {
    return say('Địa chỉ cửa hàng')
  },
  PHONE: 'Điện thoại',
  TITLE: 'Tên phiếu, số đơn, giờ',
  RECIPIENT: 'Người nhận hàng',
  CUSTOMER: 'Tên khách',
  get GOODS() {
    return say('Món')
  },
  SUMS: 'Giảm giá, tổng tiền',
  PAID: 'Đã thu, còn phải trả',
  VALID_UNTIL: 'Hạn giữ giá',
  INVOICE_QR: 'Mã QR lấy hóa đơn',
  SIGNS: 'Chỗ ký tên',
  PRINTED_AT: 'Giờ in',
  CASHIER: 'Tên người in',
  FOOTER: 'Lời cuối phiếu',
  TEXT: 'Dòng chữ',
  LINE: 'Đường kẻ',
  SPACE: 'Khoảng trống',
}

type Variable = { group: string; label: string }
const VARIABLES: Record<string, Variable> = {
  'order.number': { group: 'Đơn', label: 'Số đơn' },
  'order.label': { group: 'Đơn', label: 'Tên đơn' },
  'order.openedAt': { group: 'Đơn', label: 'Giờ mở đơn' },
  'order.day': { group: 'Đơn', label: 'Ngày bán' },
  'order.total': { group: 'Tiền', label: 'Tổng tiền' },
  'order.paid': { group: 'Tiền', label: 'Đã thu' },
  'order.due': { group: 'Tiền', label: 'Còn phải trả' },
  'customer.name': { group: 'Khách', label: 'Tên khách' },
  'customer.points': { group: 'Khách', label: 'Điểm đang có' },
  'customer.earned': { group: 'Khách', label: 'Điểm được cộng' },
  'delivery.recipient': { group: 'Giao hàng', label: 'Tên người nhận' },
  'delivery.dueAt': { group: 'Giao hàng', label: 'Giờ hẹn giao' },
  'delivery.driver': { group: 'Giao hàng', label: 'Người giao' },
  'quote.number': { group: 'Báo giá', label: 'Số báo giá' },
  'quote.title': { group: 'Báo giá', label: 'Tên báo giá' },
  'quote.customer': { group: 'Báo giá', label: 'Tên khách' },
  'quote.total': { group: 'Báo giá', label: 'Tổng tiền' },
  'quote.validUntil': { group: 'Báo giá', label: 'Giữ giá đến ngày' },
  'shop.name': {
    get group() {
      return say('Quán')
    },
    get label() {
      return say('Tên quán')
    },
  },
  'store.name': {
    get group() {
      return say('Quán')
    },
    get label() {
      return say('Tên cửa hàng')
    },
  },
  'store.address': {
    get group() {
      return say('Quán')
    },
    label: 'Địa chỉ',
  },
  'store.phone': {
    get group() {
      return say('Quán')
    },
    label: 'Điện thoại',
  },
  'print.by': { group: 'Lúc in', label: 'Người in' },
  'print.at': { group: 'Lúc in', label: 'Giờ in' },
}
/** Máy chủ mới hơn trang web thì hiện tên gốc của biến. */
export const variableOf = (key: string): Variable => VARIABLES[key] ?? { group: 'Khác', label: key }

export type Token = { text: string } | { variable: string }
export function tokens(text: string): Token[] {
  // Có nhóm bắt nên phần lẻ là tên biến.
  return text
    .split(/\{\{([^{}]*)\}\}/)
    .map((part, i) => (i % 2 === 1 ? { variable: part } : { text: part }))
    .filter((t) => 'variable' in t || t.text !== '')
}
/** "Cảm ơn [Tên khách]", để nhận ra dòng chữ trong danh sách. */
export const readable = (text: string) =>
  tokens(text)
    .map((t) => ('variable' in t ? `[${variableOf(t.variable).label}]` : t.text))
    .join('')

export type Values = Partial<Record<string, string | null | undefined>>
/**
 * Thay biến bằng giá trị, đúng một lượt: tên khách có chứa `{{…}}` vẫn in nguyên. Thiếu một giá trị
 * thì bỏ cả dòng, để không ra "Cảm ơn  !".
 */
export function fill(text: string, values: Values): string | null {
  let line = ''
  for (const token of tokens(text)) {
    const part = 'variable' in token ? values[token.variable]?.trim() : token.text
    if (!part) return null
    line += part
  }
  return line
}

const MONEY: BlockType[] = ['GOODS', 'SUMS', 'PAID']
/** Món, cộng tiền, đã thu luôn theo thứ tự đó. */
export function moneyInOrder(blocks: { type: BlockType }[]) {
  const at = blocks.map((b) => MONEY.indexOf(b.type)).filter((i) => i >= 0)
  return at.every((n, i) => i === 0 || n > (at[i - 1] ?? -1))
}

export function move<T extends { type: BlockType }>(blocks: T[], from: number, to: number): T[] {
  const block = blocks[from]
  if (!block || to < 0 || to >= blocks.length || from === to) return blocks
  const next = blocks.toSpliced(from, 1).toSpliced(to, 0, block)
  return moneyInOrder(next) ? next : blocks
}

const line = (text: string, more: Partial<LayoutBlock> = {}): LayoutBlock => ({
  type: 'TEXT',
  text,
  align: 'CENTER',
  size: 'NORMAL',
  bold: false,
  ...more,
})
const plain = (types: PrintTemplateViewStandardItem[]): LayoutBlock[] =>
  types.map((type) => ({ type }))

/** Mẫu có sẵn để bắt đầu, dựng từ các khối của chính loại phiếu đó. */
export const PRESETS: {
  name: string
  build: (t: Pick<PrintTemplateView, 'standard' | 'required'>) => LayoutBlock[]
}[] = [
  {
    name: 'Gọn',
    build: (t) => plain(t.standard.filter((b) => b === 'PHONE' || t.required.includes(b))),
  },
  { name: 'Đầy đủ', build: (t) => plain(t.standard) },
  {
    name: 'Có lời cảm ơn',
    build: (t) => [
      ...plain(t.standard.filter((b) => b !== 'FOOTER')),
      { type: 'LINE' },
      line('{{shop.name}} cảm ơn quý khách', { bold: true }),
      line('Góp ý xin gọi {{store.phone}}', { size: 'SMALL' }),
    ],
  },
]
