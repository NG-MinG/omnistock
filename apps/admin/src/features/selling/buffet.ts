import type { Buffet, OrderLineView, StoreMenu } from '@/api/generated/api'

/** Còn phục vụ, sắp hết giờ, hết giờ. Vé không giới hạn giờ thì luôn là RUNNING. */
export type BuffetPhase = 'RUNNING' | 'SOON' | 'OVER'

const MINUTE = 60_000
/** Tính theo giờ máy chủ gửi về cùng dữ liệu, vì đồng hồ của máy tính bảng hay chạy sai. */
const at = (b: Buffet) => Date.parse(b.now)

export const phaseOf = (b: Buffet): BuffetPhase =>
  b.endsAt && at(b) >= Date.parse(b.endsAt)
    ? 'OVER'
    : b.soonAt && at(b) >= Date.parse(b.soonAt)
      ? 'SOON'
      : 'RUNNING'

/** Số phút còn lại, làm tròn lên; `null` là không giới hạn giờ. */
export const minutesLeft = (b: Buffet) =>
  b.endsAt ? Math.max(0, Math.ceil((Date.parse(b.endsAt) - at(b)) / MINUTE)) : null

/** Còn nhận món theo vé. Máy chủ mới là nơi chặn. */
export const isTaking = (b: Buffet) => !b.lastOrderAt || at(b) < Date.parse(b.lastOrderAt)

export const ticketsShort = (guests: number | null | undefined, b: Buffet | null | undefined) =>
  b ? Math.max(0, (guests ?? 0) - b.tickets) : 0

/**
 * Thực đơn như bàn này được gọi: món trong vé về 0 ₫, bỏ kệ chứa vé và món chỉ bán kèm vé khác.
 * Quá giờ nhận món thì món theo vé hiện như đã hết.
 */
export function withTickets(menu: StoreMenu, buffet?: Buffet | null): StoreMenu {
  return {
    ...menu,
    categories: menu.categories.flatMap((c) => {
      if (c.tickets) return []
      if (!buffet?.categoryIds.includes(c.id)) return c.ticketOnly ? [] : [c]
      const taking = isTaking(buffet)
      return [
        {
          ...c,
          items: c.items.map((i) => ({
            ...i,
            price: 0,
            usualPrice: 0,
            schedule: null,
            channelPrices: [],
            soldOut: i.soldOut || !taking,
            ...(i.goods && { goods: { ...i.goods, tiers: [] } }),
          })),
        },
      ]
    }),
  }
}

export const ticketsOf = (menu: StoreMenu, planId: string) =>
  menu.categories.find((c) => c.tickets && c.id === planId)?.items ?? []

/** Món gọi trước lúc mua vé vẫn tính tiền (quy tắc 14). Dòng trong bill chỉ giữ tên món. */
export function orderedBefore(
  lines: OrderLineView[],
  menu: StoreMenu,
  categoryIds: string[],
): OrderLineView[] {
  const covered = new Set(
    menu.categories.flatMap((c) => (categoryIds.includes(c.id) ? c.items.map((i) => i.name) : [])),
  )
  return lines.filter(
    (l) =>
      l.status !== 'VOIDED' &&
      !l.ticket &&
      l.listPrice == null &&
      l.amount > 0 &&
      covered.has(l.name),
  )
}
