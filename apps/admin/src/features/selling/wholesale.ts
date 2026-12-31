import type { CartLine } from '@omnistock/shared/cart'
import type { PriceGroupView, StoreMenu } from '@/api/generated/api'
import { isMarketplace, type SalesChannel } from '@/lib/channels'

type Item = StoreMenu['categories'][number]['items'][number]

/** Nhiều cỡ, nhiều màu của một sản phẩm mua chung thì cộng lại. */
const sharedWith = (item: Item) => item.productId ?? item.id

/** Giá sàn do sàn chốt, giá web đã hứa với khách. */
const cheaperHere = (channel: SalesChannel) => !isMarketplace(channel) && channel !== 'WEB'

/** Tính từ giá thường, không cộng dồn với lịch giảm giá (docs/specs/CAT-11). */
function groupPrice(item: Item, group: PriceGroupView): number {
  const own = group.prices.find((p) => p.itemId === item.id)
  return own ? own.price : Math.floor((item.usualPrice * (100 - group.percent)) / 100)
}

/** Giá sỉ chỉ làm rẻ đi; cùng cách tính với máy chủ (docs/specs/CAT-10). */
export function unitPrice(item: Item, channel: SalesChannel, quantity: number): number {
  if (!cheaperHere(channel)) return item.price
  const tiers = item.goods?.tiers ?? []
  return Math.min(item.price, ...tiers.filter((t) => quantity >= t.from).map((t) => t.price))
}

/** Giỏ theo giá của danh sách hàng đang hiện: đổi kênh, đổi số lượng thì giá đổi theo. */
export function repriced(
  cart: CartLine[],
  menu: StoreMenu,
  channel: SalesChannel,
  group?: PriceGroupView,
): CartLine[] {
  const items = new Map(menu.categories.flatMap((c) => c.items.map((i) => [i.id, i])))
  const bought = new Map<string, number>()
  for (const line of cart) {
    const item = items.get(line.item.id)
    if (item) {
      bought.set(sharedWith(item), (bought.get(sharedWith(item)) ?? 0) + line.quantity)
    }
  }
  return cart.map((line) => {
    const item = items.get(line.item.id)
    if (!item) return line
    const usual = unitPrice(item, channel, bought.get(sharedWith(item)) ?? 0)
    const theirs = group && cheaperHere(channel) ? groupPrice(item, group) : usual
    const { group: _, ...rest } = line
    return {
      ...rest,
      wholesale: usual < item.price && usual <= theirs,
      ...(group && theirs < usual && { group: group.name }),
      item: { ...line.item, price: Math.min(usual, theirs) },
    }
  })
}
