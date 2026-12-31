import { addToCart, type CartLine, changeQuantity } from '@omnistock/shared/cart'
import { useEffect, useMemo, useRef, useState } from 'react'
import type { GuestItem, GuestMenu } from '@/api/generated/api'
import { loadDraft, saveDraft, tabStorage } from './draft'
import { MAX_QUANTITY } from './limits'

export type Basket = ReturnType<typeof useBasket>

/** Giỏ của khách: sống qua lần tải lại trang, giá luôn theo danh sách hàng mới nhất. */
export function useBasket(
  visitKey: string,
  menu: GuestMenu | undefined,
  /** Có câu thì hiện, `undefined` là khách vừa sửa giỏ nên câu cũ hết đúng. */
  tell: (problem: string | undefined) => void,
) {
  const [chosen, setCart] = useState<CartLine[]>([])
  // Một mã cho một lượt gửi: gửi lại sau khi đứt mạng thì cửa hàng không nhận hai lần.
  const id = useRef<string>(crypto.randomUUID())
  const restored = useRef(false)
  const say = useRef(tell)
  say.current = tell

  useEffect(() => {
    if (!menu || restored.current) return
    restored.current = true
    const draft = loadDraft(tabStorage(), visitKey, menu)
    if (!draft) return
    id.current = draft.round
    setCart(draft.cart.reduce<CartLine[]>(addToCart, []))
    if (draft.dropped)
      say.current('Vài thứ bạn chọn lúc nãy vừa hết hoặc hết giờ bán nên đã được bỏ ra.')
  }, [menu, visitKey])
  useEffect(() => {
    if (restored.current) saveDraft(tabStorage(), visitKey, id.current, chosen)
  }, [chosen, visitKey])

  const cart = useMemo(() => (menu ? repriced(chosen, menu) : chosen), [chosen, menu])
  const picked = new Map<string, number>()
  for (const l of cart) picked.set(l.item.id, (picked.get(l.item.id) ?? 0) + l.quantity)

  function edit(change: (now: CartLine[]) => CartLine[]) {
    tell(undefined)
    setCart((now) => change(now).map(capped))
  }
  const add = (line: Omit<CartLine, 'key'>) => edit((now) => addToCart(now, line))
  const renew = () => {
    id.current = crypto.randomUUID()
  }

  /**
   * Đổi số ngay trên thẻ mặt hàng. Gõ hẳn số lớn hơn thì thêm theo lần chọn sau cùng; bớt thì bớt từ lần
   * chọn sau cùng. Trả `false` khi thêm một ở mặt hàng có tùy chọn: phải mở mặt hàng ra để chọn.
   */
  function count(item: GuestItem, wanted: number): boolean {
    const lines = cart.filter((l) => l.item.id === item.id)
    const by = wanted - lines.reduce((sum, l) => sum + l.quantity, 0)
    const last = lines.at(-1)
    if (by > 0) {
      if (item.optionGroupIds.length > 0 && (by === 1 || !last)) return false
      add(last ? { ...last, quantity: by } : { item, options: [], quantity: by, note: '' })
      return true
    }
    edit((now) => {
      let left = -by
      let next = now
      for (const l of now.filter((n) => n.item.id === item.id).toReversed()) {
        const off = Math.min(left, l.quantity)
        next = changeQuantity(next, l.key, -off)
        left -= off
      }
      return next
    })
    return true
  }

  return {
    cart,
    picked,
    id,
    add,
    count,
    renew,
    change: (key: string, by: number) => edit((now) => changeQuantity(now, key, by)),
    // Đổi ghi chú là đổi dòng: có thể nhập vào dòng khác cùng mặt hàng, cùng ghi chú.
    annotate: (line: CartLine, note: string) =>
      edit((now) =>
        addToCart(
          now.filter((l) => l.key !== line.key),
          { ...line, note },
        ),
      ),
    clear: () => {
      renew()
      setCart([])
    },
  }
}

const capped = (line: CartLine): CartLine => ({
  ...line,
  quantity: Math.min(MAX_QUANTITY, line.quantity),
})

/** Cửa hàng đổi giá khi khách đang chọn thì giỏ đổi theo, để tổng tiền khách thấy là tổng cửa hàng tính. */
export function repriced(cart: CartLine[], menu: GuestMenu): CartLine[] {
  const items = new Map(menu.categories.flatMap((c) => c.items.map((i) => [i.id, i] as const)))
  const options = new Map(
    menu.optionGroups.flatMap((g) => g.options.map((o) => [o.id, o] as const)),
  )
  return cart.map((l) => ({
    ...l,
    item: items.get(l.item.id) ?? l.item,
    options: l.options.map((o) => options.get(o.id) ?? o),
  }))
}
