import { type CartLine, groupsOf, optionProblem, toRound } from '@omnistock/shared/cart'
import type { GuestMenu } from '@/api/generated/api'

const STORED = 'omnistock.gio'
const LASTS = 2 * 60 * 60 * 1000

type Draft = { visit: string; round: string; savedAt: number; lines: ReturnType<typeof toRound> }
type Restored = { round: string; cart: Omit<CartLine, 'key'>[]; dropped: boolean }

/** Trình duyệt chặn lưu thì trả `undefined`; khách vẫn chọn hàng được. */
export function tabStorage(): Storage | undefined {
  try {
    return sessionStorage
  } catch {
    return undefined
  }
}

/**
 * Điện thoại hay tự tải lại trang khi khách chuyển sang ứng dụng khác. Giữ mặt hàng đang chọn trong đúng
 * thẻ này, kèm mã lượt gọi: nếu lần gửi trước đã tới cửa hàng thì gửi lại cũng không thành hai lượt.
 */
export function saveDraft(
  storage: Storage | undefined,
  visit: string,
  round: string,
  cart: CartLine[],
) {
  try {
    if (cart.length === 0) storage?.removeItem(STORED)
    else {
      const draft: Draft = { visit, round, savedAt: Date.now(), lines: toRound(cart) }
      storage?.setItem(STORED, JSON.stringify(draft))
    }
  } catch {
    // Không lưu được thì chỉ mất tiện, không mất đơn.
  }
}

/** Tên và giá luôn lấy từ danh sách hàng hiện tại; mặt hàng đã hết hay đổi tùy chọn thì bỏ ra. */
export function loadDraft(
  storage: Storage | undefined,
  visit: string,
  menu: GuestMenu,
): Restored | null {
  let draft: Draft
  try {
    draft = JSON.parse(storage?.getItem(STORED) ?? 'null') as Draft
    if (draft?.visit !== visit || !(Date.now() - draft.savedAt < LASTS)) return null
    const items = menu.categories.filter((c) => c.serving).flatMap((c) => c.items)
    const cart = draft.lines.flatMap((l) => {
      const item = items.find((i) => i.id === l.itemId && !i.soldOut)
      if (!item) return []
      const options = groupsOf(menu, item)
        .flatMap((g) => g.options)
        .filter((o) => l.optionIds.includes(o.id) && !o.soldOut)
      const complete =
        options.length === l.optionIds.length && !optionProblem(menu, item, new Set(l.optionIds))
      return complete ? [{ item, options, quantity: l.quantity, note: l.note ?? '' }] : []
    })
    return { round: draft.round, cart, dropped: cart.length < draft.lines.length }
  } catch {
    return null
  }
}
