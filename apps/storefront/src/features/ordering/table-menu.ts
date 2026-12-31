import type { Buffet, GuestCategory, GuestItem, GuestMenu } from '@/api/generated/api'

export type TableItem = GuestItem & {
  /** Món theo vé: không tính tiền món, tùy chọn có giá vẫn tính. */
  inTicket?: true
}
export type TableMenu = Omit<GuestMenu, 'categories'> & {
  categories: (Omit<GuestCategory, 'items'> & {
    items: TableItem[]
    /** Chỉ xem, chưa gọi được, vì sao. */
    locked?: string
  })[]
}

const at = (b: Buffet) => Date.parse(b.now)
export const isTaking = (b: Buffet) => !b.lastOrderAt || at(b) < Date.parse(b.lastOrderAt)

/** Tính theo giờ quán gửi về, vì đồng hồ điện thoại của khách có thể sai. */
export const minutesLeft = (b: Buffet) =>
  b.endsAt ? Math.max(0, Math.ceil((Date.parse(b.endsAt) - at(b)) / 60_000)) : null

/**
 * Thực đơn theo vé của bàn: món trong vé 0 ₫, để tổng tiền khách thấy là tổng quán tính.
 * Máy chủ vẫn là nơi quyết món nào theo vé (docs/specs/DIN-9, quy tắc 13).
 */
export function menuAt(menu: GuestMenu, buffet: Buffet | null | undefined): TableMenu {
  return {
    ...menu,
    categories: menu.categories.map((c) => {
      if (!buffet?.categoryIds.includes(c.id)) {
        // `serving: false` để giỏ cũ và "Gọi thêm" cũng không đưa món này vào lại.
        return c.ticketOnly ? { ...c, serving: false, locked: 'Chỉ bán kèm vé' } : c
      }
      const items = c.items.map((i) => ({
        ...i,
        price: 0,
        usualPrice: null,
        schedule: null,
        inTicket: true as const,
      }))
      return isTaking(buffet)
        ? { ...c, items }
        : { ...c, items, serving: false, locked: 'Hết giờ gọi theo vé' }
    }),
  }
}
