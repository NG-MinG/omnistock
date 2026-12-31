import { Clock, Pencil, User } from 'lucide-react'
import type { StockCardEntry, StockLevelView, StoreView } from '@/api/generated/api'
import { FoodTile } from '@/components/food-tile'
import { IconTile } from '@/components/icon-tile'
import { Meta } from '@/components/meta'
import { OlderRows } from '@/components/older-rows'
import { LoadError, LoadingPage } from '@/components/page-states'
import { Paged } from '@/components/pager'
import { Button } from '@/components/ui/button'
import { Sheet, SheetContent, SheetFooter, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { formatDateTime } from '@/lib/format'
import { formatQuantity, signed, unitCostText } from '@/lib/quantity'
import { sayReason } from '@/lib/reasons'
import { say } from '@/lib/wording'
import { useStockCard } from './batched'
import { ENTRY_ICON, ENTRY_KIND, ISSUE_REASONS } from './labels'

type Props = { store: StoreView; item: StockLevelView; onEdit?: () => void; onClose: () => void }

/** Thẻ kho: từng lần vào, ra và còn bao nhiêu sau đó. */
export function StockCardSheet({ store, item, onEdit, onClose }: Props) {
  const { query, first, rows: entries } = useStockCard(store.id, item.id)
  return (
    <Sheet open onOpenChange={(open) => !open && onClose()}>
      <SheetContent>
        <SheetHeader className="border-b">
          <div className="flex items-start gap-3 pr-8">
            <FoodTile kind="stock" name={item.name} photoId={item.photoId} size="lg" />
            <div className="min-w-0">
              <SheetTitle>{item.name}</SheetTitle>
              {first && (
                <p className="display text-2xl tabular-nums">
                  <span className="sr-only">Còn </span>
                  {formatQuantity(first.onHand, item.unit)}
                </p>
              )}
              {item.unitCost != null && (
                <p className="text-muted-foreground text-xs tabular-nums">
                  Giá vốn {unitCostText(item.unitCost, item.unit)}
                </p>
              )}
            </div>
          </div>
          {entries && entries.length > 1 && <Balance entries={entries} lowAt={item.lowAt} />}
        </SheetHeader>
        {/* biome-ignore lint/a11y/noNoninteractiveTabindex: vùng cuộn phải tới được bằng bàn phím */}
        <div tabIndex={0} className="flex-1 overflow-y-auto overscroll-contain px-4 outline-none">
          {query.isPending && <LoadingPage shape="rows" />}
          {query.isError && !first && (
            <LoadError error={query.error} retry={() => void query.refetch()} />
          )}
          {entries?.length === 0 && (
            <p className="py-4 text-muted-foreground">Chưa có lần nhập, xuất nào.</p>
          )}
          <Paged rows={entries ?? []} label="thẻ kho" inset>
            {(rows) => (
              <ul className="divide-y">
                {rows.map((e) => (
                  <li
                    key={e.id}
                    className="grid grid-cols-[auto_minmax(0,1fr)_auto] gap-x-3 py-2.5"
                  >
                    <span className="row-span-2 self-center">
                      <IconTile icon={ENTRY_ICON[e.kind]} quiet={e.quantity < 0} />
                    </span>
                    <span className="break-words font-normal">
                      {sayReason(e.reason ? ISSUE_REASONS[e.reason] : ENTRY_KIND[e.kind], e)}
                    </span>
                    <span
                      className={`text-right font-medium tabular-nums ${e.quantity > 0 ? 'text-primary' : ''}`}
                    >
                      {signed(e.quantity, item.unit)}
                    </span>
                    <span className="flex flex-wrap gap-x-3 text-muted-foreground text-xs">
                      <Meta icon={Clock} label="lúc">
                        {formatDateTime(e.at)}
                      </Meta>
                      <Meta icon={User} label="bởi">
                        {e.by ?? 'khách tự gọi'}
                      </Meta>
                    </span>
                    <span className="text-right text-muted-foreground text-xs tabular-nums">
                      còn {formatQuantity(e.balance, item.unit)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </Paged>
          <OlderRows query={query} loaded={entries?.length ?? 0} inset />
        </div>
        {onEdit && (
          <SheetFooter className="border-t">
            <Button variant="secondary" onClick={onEdit}>
              <Pencil aria-hidden />
              {say('Sửa nguyên liệu')}
            </Button>
          </SheetFooter>
        )}
      </SheetContent>
    </Sheet>
  )
}

/** Tồn lên xuống theo thời gian; vạch đứt là mức nhắc. Số từng lần có ở danh sách bên dưới. */
function Balance({ entries, lowAt }: { entries: StockCardEntry[]; lowAt: number }) {
  const steps = entries.toReversed()
  const start = Date.parse(steps[0]?.at ?? '')
  const span = Math.max(1, Date.parse(steps.at(-1)?.at ?? '') - start)
  const values = [0, lowAt, ...steps.map((e) => e.balance)]
  const top = Math.max(...values)
  const height = Math.max(1, top - Math.min(...values))
  const x = (at: string) => ((Date.parse(at) - start) / span) * 100
  const y = (value: number) => ((top - value) / height) * 40
  const line = steps
    .map((e, i) => (i === 0 ? `M0 ${y(e.balance)}` : `H${x(e.at)}V${y(e.balance)}`))
    .join('')
  return (
    <svg
      aria-hidden="true"
      viewBox="0 -2 100 44"
      preserveAspectRatio="none"
      className="mt-2 h-20 w-full text-primary"
    >
      <path d={`${line}V${y(0)}H0Z`} className="fill-tint" />
      <path
        d={line}
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinejoin="round"
        vectorEffect="non-scaling-stroke"
      />
      {lowAt > 0 && (
        <path
          d={`M0 ${y(lowAt)}H100`}
          stroke="currentColor"
          strokeWidth="1.5"
          strokeDasharray="4 4"
          vectorEffect="non-scaling-stroke"
          className="text-warn-ink"
        />
      )}
    </svg>
  )
}
