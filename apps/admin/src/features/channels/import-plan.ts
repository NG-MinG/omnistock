import type { ImportOrderRequest, Preview, PreviewListing } from '@/api/generated/api'
import type { FileOrder, Listing, MarketFile } from './market-file'

export type Fate =
  /** Ghi được ngay. */
  | 'READY'
  /** Còn hàng chưa ghép. */
  | 'MATCH'
  /** Người dùng phải tự xem. */
  | 'REVIEW'
  /** Sàn đã hủy hoặc trả, mà ở đây đã ghi là bán. */
  | 'RETURN'
  | 'SKIP'

export type Planned = {
  code: string
  fate: Fate
  /** Vì sao không ghi. */
  why: string
  order: FileOrder
  /** Tiền hàng trừ voucher của shop. Máy chủ tự cộng lại khi ghi. */
  total: number
  /** Đặt lâu rồi, kho có thể đã trừ. */
  old: boolean
  /** Thấp hơn giá kênh bao nhiêu phần trăm, khi tới mức cảnh báo. */
  low: number | undefined
  /** Đơn đã có trong Omnistock, ở cửa hàng này. */
  existing: { orderId: string; label: string } | undefined
}

/** Một mã hàng trên sàn; vài tên trong file có thể cùng một mã. */
export type Shelf = PreviewListing & {
  orders: number
  /** Cùng một mã mà file ghi nhiều phân loại: ghép vào một hàng là trừ sai kho. */
  variants: number
}

export const listingKey = ({ sku = '', name = '', variant = '' }: Listing) =>
  JSON.stringify([sku, name, variant])

/** Hàng của các đơn có thể ghi, mỗi thứ một lần. */
export const listingsOf = (orders: FileOrder[]): Listing[] => [
  ...new Map(
    orders
      .filter((o) => o.state === 'SOLD')
      .flatMap((o) => o.lines)
      .map((l) => [listingKey(l.listing), l.listing]),
  ).values(),
]

/** Đơn đủ mã và ngày để hỏi máy chủ đã ghi chưa. */
export const placedOf = (orders: FileOrder[]) =>
  orders.flatMap(({ code, orderedAt }) =>
    orderedAt && /^[A-Z0-9][A-Z0-9._/-]{2,29}$/.test(code) ? [{ code, orderedAt }] : [],
  )

/** Trạng thái phụ, cột trả hàng cũng làm thành lạ, nên chữ ở cột chính có thể trông vẫn quen. */
const strange = ({ status }: FileOrder) =>
  status ? `Trạng thái lạ: “${status}”` : 'Không có trạng thái'

const permilleBelow = (list: number, sold: number) =>
  list <= 0 || sold >= list ? 0 : Math.trunc(((list - sold) * 1000) / list)

export function planOf(
  file: MarketFile,
  preview: Preview,
  asked: Listing[],
): { orders: Planned[]; shelves: Shelf[] } {
  const seen = new Map(preview.orders.map((o) => [o.code, o]))
  const goods = new Map(preview.listings.map((l, i) => [listingKey(asked[i] ?? {}), l]))
  const found = (listing: Listing) => goods.get(listingKey(listing))
  const orders = file.orders.map((order): Planned => {
    const sum = order.lines.reduce((s, l) => s + l.amount, 0)
    const total = sum - order.voucher
    const there = seen.get(order.code)
    const { existing } = there ?? {}
    const planned = (fate: Fate, why = ''): Planned => ({
      code: order.code,
      fate,
      why,
      order,
      total,
      old: there?.old ?? false,
      low: fate === 'READY' ? lowOf(order, total, found, preview.lowPercent) : undefined,
      existing:
        existing?.orderId && existing.label
          ? { orderId: existing.orderId, label: existing.label }
          : undefined,
    })
    const undone = order.state === 'CANCELLED' || order.state === 'RETURNED'
    const undoing = order.state === 'CANCELLED' ? 'Sàn đã hủy' : 'Sàn ghi có trả hàng'
    if (existing) {
      if (existing.returned) return planned('SKIP', undone ? 'Đã trả hàng xong' : 'Đã ghi trước đó')
      if (order.state === 'UNKNOWN') {
        return planned('REVIEW', `Đã ghi. ${strange(order)}, xem trên sàn đơn này đã hủy chưa`)
      }
      return !undone
        ? planned('SKIP', 'Đã ghi trước đó')
        : planned('RETURN', existing.orderId ? undoing : `${undoing}, đơn ở chi nhánh khác`)
    }
    if (order.state === 'CANCELLED') return planned('SKIP', 'Đã hủy trên sàn')
    if (order.state === 'WAITING') return planned('SKIP', 'Chưa xác nhận, nhập ở lần sau')
    if (order.state === 'RETURNED') {
      return planned('REVIEW', 'Sàn ghi có trả hàng. Khách còn giữ hàng nào thì ghi tay hàng đó')
    }
    if (order.problem) return planned('REVIEW', order.problem)
    if (order.state === 'UNKNOWN') return planned('REVIEW', strange(order))
    if (total <= 0) return planned('REVIEW', 'Đơn còn 0 ₫ sau giảm giá')
    const matched = order.lines.map((l) => found(l.listing))
    const stuck = matched.find((m) => m?.problem)
    if (stuck?.problem) return planned('REVIEW', stuck.problem)
    if (matched.some((m) => !m?.itemId)) return planned('MATCH')
    return planned('READY')
  })
  return { orders, shelves: shelvesOf(orders, asked, found) }
}

/** Cùng cách xét với máy chủ: từng dòng, rồi cả đơn sau voucher. */
function lowOf(
  order: FileOrder,
  total: number,
  found: (listing: Listing) => PreviewListing | undefined,
  percent: number,
): number | undefined {
  let listed = 0
  let lowest = 0
  for (const line of order.lines) {
    const match = found(line.listing)
    const pieces = line.quantity * (match?.pieces ?? 1)
    const price = match?.listPrice ?? 0
    listed += price * pieces
    lowest = Math.max(lowest, permilleBelow(price, Math.floor(line.amount / pieces)))
  }
  lowest = Math.max(lowest, permilleBelow(listed, total))
  return lowest >= percent * 10 ? Math.floor(lowest / 10) : undefined
}

function shelvesOf(
  orders: Planned[],
  asked: Listing[],
  found: (listing: Listing) => PreviewListing | undefined,
): Shelf[] {
  const shelves = new Map<string, Shelf>()
  const variants = new Map<string, Set<string>>()
  const codeOf = (listing: Listing) => found(listing)?.code ?? ''
  for (const listing of asked) {
    const match = found(listing)
    if (!match) continue
    const names = variants.get(match.code) ?? new Set()
    variants.set(match.code, names.add(listing.variant ?? ''))
    shelves.set(match.code, { ...match, orders: 0, variants: names.size })
  }
  for (const { fate, order } of orders) {
    if (fate === 'SKIP' || fate === 'RETURN' || order.state !== 'SOLD') continue
    for (const code of new Set(order.lines.map((l) => codeOf(l.listing)))) {
      const shelf = shelves.get(code)
      if (shelf) shelf.orders++
    }
  }
  return [...shelves.values()].filter((s) => s.orders > 0).sort((a, b) => b.orders - a.orders)
}

/** Gửi kèm thứ đang hiện, để máy chủ từ chối khi ghép hay giá vừa đổi. */
export function requestOf(
  { order }: Planned,
  id: string,
  preview: Preview,
  asked: Listing[],
): ImportOrderRequest {
  const goods = new Map(preview.listings.map((l, i) => [listingKey(asked[i] ?? {}), l]))
  return {
    id,
    code: order.code,
    orderedAt: order.orderedAt ?? '',
    handedOver: order.handedOver ?? false,
    voucher: order.voucher,
    lines: order.lines.map(({ listing, quantity, amount }) => {
      const match = goods.get(listingKey(listing))
      return {
        listing,
        quantity,
        amount,
        itemId: match?.itemId ?? null,
        pieces: match?.pieces ?? null,
        listPrice: match?.listPrice ?? null,
      }
    }),
  }
}
