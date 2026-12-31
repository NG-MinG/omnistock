import { type CartLine, groupsOf, optionProblem } from '@omnistock/shared/cart'
import type { GuestLine, GuestMenu } from '@/api/generated/api'

/**
 * Dòng giỏ để gọi thêm đúng món đã gọi. Bill chỉ có tên, nên tìm theo tên trong thực đơn hiện tại;
 * món đã hết, ngoài giờ, đổi tùy chọn hay trùng tên thì thôi, khách tự chọn ở thực đơn.
 */
export function orderAgain(
  menu: GuestMenu,
  line: Pick<GuestLine, 'name' | 'options'>,
): Omit<CartLine, 'key'> | null {
  const found = menu.categories.flatMap((c) =>
    c.items.filter((i) => i.name === line.name).map((item) => ({ item, serving: c.serving })),
  )
  const [match] = found
  if (found.length !== 1 || !match?.serving || match.item.soldOut) return null
  const options = groupsOf(menu, match.item)
    .flatMap((g) => g.options)
    .filter((o) => line.options.includes(o.name) && !o.soldOut)
  const complete =
    options.length === line.options.length &&
    !optionProblem(menu, match.item, new Set(options.map((o) => o.id)))
  return complete ? { item: match.item, options, quantity: 1, note: '' } : null
}
