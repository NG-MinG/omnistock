import type { GuestMenu } from '@/api/generated/api'

/** Cửa hàng chỉ bán hàng nguyên món thì gọi là "hàng", có bếp thì gọi là "món". */
export const nounOf = (menu: GuestMenu) => {
  const items = menu.categories.flatMap((c) => c.items)
  return items.length > 0 && items.every((i) => i.goods) ? 'hàng' : 'món'
}
