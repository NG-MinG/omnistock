const NUMBER = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 3 })
const BIG: Record<string, string> = { g: 'kg', ml: 'lít', mm: 'm' }
export const MAX_QUANTITY = 1_000_000_000

/** Sổ giữ gam và mililít; người dùng đọc kg và lít khi số lớn. */
export function formatQuantity(quantity: number, unit: string): string {
  const big = BIG[unit]
  return big && Math.abs(quantity) >= 1000
    ? `${NUMBER.format(quantity / 1000)} ${big}`
    : `${NUMBER.format(quantity)} ${unit}`
}

export const signed = (quantity: number, unit: string) =>
  `${quantity > 0 ? '+' : quantity < 0 ? '−' : ''}${formatQuantity(Math.abs(quantity), unit)}`

/** Các đơn vị nhập được, đơn vị lớn trước. */
export function entryUnits(unit: string): { name: string; factor: number }[] {
  const big = BIG[unit]
  return big
    ? [
        { name: big, factor: 1000 },
        { name: unit, factor: 1 },
      ]
    : [{ name: unit, factor: 1 }]
}

export type Pack = { unit: string; size: number }

/** 234 viên -> "2 hộp 3 vỉ 4 viên". Chưa đủ quy cách nào thì null. Quy cách lớn đứng trước. */
export function packed(quantity: number, unit: string, packs: Pack[]): string | null {
  const parts: string[] = []
  let left = quantity
  for (const pack of packs) {
    const count = Math.floor(left / pack.size)
    if (count < 1) continue
    parts.push(`${NUMBER.format(count)} ${pack.unit}`)
    left -= count * pack.size
  }
  if (parts.length === 0) return null
  return [...parts, ...(left > 0 ? [`${NUMBER.format(left)} ${unit}`] : [])].join(' ')
}

/**
 * "1,5" kg -> 1500. Dấu chấm theo sau đúng ba chữ số là phân cách hàng nghìn, còn lại là dấu thập
 * phân; "0.500" luôn là nửa. Không ra số nguyên theo đơn vị nhỏ nhất thì null.
 */
export function parseQuantity(text: string, factor: number): number | null {
  const typed = parseNumber(text)
  if (typed === null) return null
  const quantity = Math.round(typed * factor * 1000) / 1000
  return Number.isInteger(quantity) && quantity <= MAX_QUANTITY ? quantity : null
}

function parseNumber(text: string): number | null {
  const plain = text
    .trim()
    .replace(/^0\.(?=\d)/, '0,')
    .replace(/\.(?=\d{3}(\D|$))/g, '')
    .replace(',', '.')
  return /^\d+(\.\d+)?$/.test(plain) ? Number(plain) : null
}

/** Giá một kg, một lít hay một đơn vị đếm: người mua hàng nói giá theo đơn vị lớn. */
export function unitPrice(amount: number, quantity: number, unit: string): string {
  const factor = BIG[unit] ? 1000 : 1
  return `${NUMBER.format(Math.round((amount / quantity) * factor))} ₫/${BIG[unit] ?? unit}`
}

/** Giá vốn API trả bằng phần nghìn đồng một đơn vị nhỏ nhất. */
export const unitCostText = (unitCost: number, unit: string) => unitPrice(unitCost, 1000, unit)

/** Tăng, giảm số đang gõ, giữ phần lẻ: "12,5" thêm 1 là "13,5". Trống thì tính từ 0. Đã chạm mức thì null. */
export function nudge(text: string, by: number, min: number, max: number): string | null {
  const now = text.trim() ? parseNumber(text) : 0
  if (now === null) return null
  const next = Math.min(max, Math.max(min, Math.round((now + by) * 1000) / 1000))
  return next === now && text.trim() ? null : String(next).replace('.', ',')
}
