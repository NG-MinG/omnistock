/** Phần thực đơn mà giỏ món cần. Thực đơn của nhân viên và của khách đều khớp. */
type Option = { id: string; name: string; price: number; soldOut: boolean; shortOfStock?: boolean }
type OptionGroup = {
  id: string
  name: string
  minSelect: number
  maxSelect: number
  options: Option[]
}
type Item = {
  id: string
  name: string
  /** Món bán theo cân thì là giá một kg, một mét, một lít. */
  price: number
  optionGroupIds: string[]
  measure?: 'KILOGRAM' | 'METER' | 'LITER' | null
  service?: boolean
}
type Menu = { optionGroups: OptionGroup[] }
type RoundItem = {
  itemId: string
  optionIds: string[]
  quantity: number
  measured?: number
  note?: string
  workerId?: string
}

export type CartLine = {
  key: string
  item: Item
  options: Option[]
  quantity: number
  /** Gam, milimét hay mililít của một lần cân; dòng này luôn có số lượng 1. */
  measured?: number
  note: string
  /** Đang hưởng giá sỉ theo số lượng. */
  wholesale?: boolean
  /** Tên nhóm khách, khi giá của nhóm là giá rẻ nhất. */
  group?: string
  /** Giá đã hứa trong báo giá. */
  quoted?: boolean
  /** Người làm dịch vụ này. Hai người cùng làm một dịch vụ thì là hai dòng. */
  workerId?: string
}

/** Món gọi quá mức này là gõ nhầm. */
const MOST_PORTIONS = 999
/** Gạch, vít bán ở quầy hàng nghìn một lần. */
export const MOST_GOODS = 99_999

const keyOf = (line: Omit<CartLine, 'key'>) =>
  [
    line.item.id,
    ...line.options.map((o) => o.id).sort(),
    line.note.trim(),
    ...(line.workerId ? [line.workerId] : []),
  ].join('|')

/** Cùng món, cùng tùy chọn, cùng ghi chú thì cộng dồn. Mỗi lần cân thì luôn là một dòng riêng. */
export function addToCart(
  cart: CartLine[],
  line: Omit<CartLine, 'key'>,
  most = MOST_PORTIONS,
): CartLine[] {
  if (line.measured) {
    return [...cart, { ...line, key: crypto.randomUUID(), quantity: 1, note: line.note.trim() }]
  }
  const key = keyOf(line)
  return cart.some((l) => l.key === key)
    ? cart.map((l) =>
        l.key === key ? { ...l, quantity: Math.min(most, l.quantity + line.quantity) } : l,
      )
    : [...cart, { ...line, key, note: line.note.trim() }]
}

export const changeQuantity = (
  cart: CartLine[],
  key: string,
  by: number,
  most = MOST_PORTIONS,
): CartLine[] =>
  cart
    .map((l) => (l.key === key ? { ...l, quantity: Math.min(most, l.quantity + by) } : l))
    .filter((l) => l.quantity > 0)

/** Sửa một dòng tại chỗ, dùng cho lần cân: đổi số cân thì dòng không nhảy xuống cuối. */
export const replaceLine = (cart: CartLine[], key: string, line: Omit<CartLine, 'key'>) =>
  cart.map((l) => (l.key === key ? { ...line, key } : l))

/** Ghi người làm; trùng với dòng đã có của người đó thì dồn lại. */
export function workedBy(
  cart: CartLine[],
  key: string,
  workerId: string,
  most = MOST_PORTIONS,
): CartLine[] {
  const line = cart.find((l) => l.key === key)
  if (!line) return cart
  const { workerId: _, ...rest } = line
  const next = { ...rest, ...(workerId && { workerId }) }
  const to = keyOf(next)
  if (to === key) return cart
  const same = cart.find((l) => l.key === to)
  if (!same) return cart.map((l) => (l.key === key ? { ...next, key: to } : l))
  return cart
    .filter((l) => l.key !== key)
    .map((l) => (l.key === to ? { ...l, quantity: Math.min(most, l.quantity + line.quantity) } : l))
}

/** Số phần, hoặc số lần cân, của từng món trong giỏ. */
export function countsOf(cart: CartLine[]): Map<string, number> {
  const counts = new Map<string, number>()
  for (const l of cart) counts.set(l.item.id, (counts.get(l.item.id) ?? 0) + l.quantity)
  return counts
}

/** Làm tròn tới đồng, nửa đồng thì lên: cùng cách tính với máy chủ (docs/specs/CAT-12). */
export const shareOf = (perUnit: number, measured: number) =>
  Math.floor((perUnit * measured + 500) / 1000)

export const lineAmount = (line: Omit<CartLine, 'key'>) => {
  const { price } = line.item
  const one = line.measured === undefined ? price : shareOf(price, line.measured)
  return (one + line.options.reduce((sum, o) => sum + o.price, 0)) * line.quantity
}

export const toRound = (cart: CartLine[]): RoundItem[] =>
  cart.map((l) => ({
    itemId: l.item.id,
    optionIds: l.options.map((o) => o.id),
    quantity: l.quantity,
    ...(l.measured && { measured: l.measured }),
    ...(l.note && { note: l.note }),
    ...(l.workerId && { workerId: l.workerId }),
  }))

export const groupsOf = (menu: Menu, item: Item) =>
  item.optionGroupIds.flatMap((id) => menu.optionGroups.filter((g) => g.id === id))

/** Câu báo nhóm nào chưa chọn đúng; undefined là được. */
export function optionProblem(menu: Menu, item: Item, chosen: Set<string>) {
  for (const g of groupsOf(menu, item)) {
    const count = g.options.filter((o) => chosen.has(o.id)).length
    if (count < g.minSelect) return `${g.name}: chọn ít nhất ${g.minSelect}`
    if (count > g.maxSelect) return `${g.name}: chọn nhiều nhất ${g.maxSelect}`
  }
  return undefined
}
