import type { SalesReport, StoreView } from '@/api/generated/api'
import { FoodTile } from '@/components/food-tile'
import { ItemName } from '@/components/item-name'
import { formatDigits, formatVnd } from '@/lib/format'
import { measuredText } from '@/lib/measure'
import { say } from '@/lib/wording'
import { ShareBar } from './share-bar'
import { usePhotos } from './use-menu-items'

const TOP = 5

/** Năm món bán được nhiều tiền nhất. */
export function TopItems({ store, items }: { store: StoreView; items: SalesReport['items'] }) {
  const photoOf = usePhotos(store)
  const top = items.filter((i) => i.amount > 0).slice(0, TOP)
  const total = items.reduce((sum, i) => sum + i.amount, 0)
  if (top.length === 0)
    return <p className="py-3 text-muted-foreground">{say('Chưa bán món nào.')}</p>
  return (
    <ol className="divide-y">
      {top.map((i) => (
        <li key={i.itemId} className="flex items-center gap-3 py-2.5">
          <FoodTile name={i.name} photoId={photoOf(i.itemId)} />
          <span className="min-w-0 flex-1">
            <span className="flex items-baseline gap-3">
              <ItemName className="flex-1 font-medium" name={i.name} />
              <span className="shrink-0 font-medium tabular-nums">{formatVnd(i.amount)}</span>
            </span>
            <span className="flex items-center gap-3">
              <span className="w-16 shrink-0 text-muted-foreground text-xs tabular-nums">
                {i.measure
                  ? measuredText(i.measured, i.measure)
                  : say(`${formatDigits(i.quantity)} phần`)}
              </span>
              <span className="flex-1">
                <ShareBar value={i.amount} most={top[0]?.amount ?? 1} total={total} />
              </span>
            </span>
          </span>
        </li>
      ))}
    </ol>
  )
}
