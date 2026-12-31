import { Clock, SearchX, Store, Truck } from 'lucide-react'
import { useDeferredValue, useState } from 'react'
import { type StockLotView, useFindStockLots } from '@/api/generated/api'
import { EmptyState } from '@/components/empty-state'
import { FoodTile } from '@/components/food-tile'
import { SearchBox } from '@/components/list-toolbar'
import { Meta } from '@/components/meta'
import { LoadError, LoadingPage } from '@/components/page-states'
import { Paged } from '@/components/pager'
import { Section } from '@/components/section'
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { formatDateTime, formatDay } from '@/lib/format'
import { formatQuantity } from '@/lib/quantity'

/** Nhà sản xuất báo thu hồi một lô: lô đó đã về cửa hàng nào, còn bao nhiêu. */
export function LotSheet({ onClose }: { onClose: () => void }) {
  const [find, setFind] = useState('')
  const lot = useDeferredValue(find.trim())
  const ready = lot.length >= 2
  const lots = useFindStockLots({ lot }, { query: { enabled: ready } })
  const found = lots.data ?? []
  const groups = [
    { title: 'Ước còn trong kho', rows: found.filter((l) => l.left > 0) },
    { title: 'Đã hết hoặc đã bỏ', rows: found.filter((l) => l.left <= 0) },
  ].filter((g) => g.rows.length > 0)
  return (
    <Sheet open onOpenChange={(open) => !open && onClose()}>
      <SheetContent>
        <SheetHeader className="border-b">
          <SheetTitle>Tra số lô</SheetTitle>
          <div className="flex pt-1">
            <SearchBox
              label="Số lô in trên vỏ"
              wide
              autoFocus
              maxLength={40}
              value={find}
              onChange={(e) => setFind(e.target.value)}
            />
          </div>
        </SheetHeader>
        {/* biome-ignore lint/a11y/noNoninteractiveTabindex: vùng cuộn phải tới được bằng bàn phím */}
        <div tabIndex={0} className="flex-1 overflow-y-auto overscroll-contain px-4 outline-none">
          {ready && lots.isPending && <LoadingPage shape="rows" />}
          {ready && lots.isError && !lots.data && (
            <LoadError error={lots.error} retry={() => void lots.refetch()} />
          )}
          {!ready && (
            <p className="py-4 text-muted-foreground">
              Tìm ở mọi cửa hàng bạn quản lý, kể cả đợt đã bán hết.
            </p>
          )}
          {ready && lots.data?.length === 0 && (
            <EmptyState icon={SearchX} title={`Chưa ghi lô nào có “${lot}”.`} />
          )}
          {ready &&
            groups.map((g) => (
              <Section key={g.title} title={g.title}>
                <Paged rows={g.rows} label={g.title} filter={lot} inset>
                  {(rows) => (
                    <ul className="divide-y">
                      {rows.map((l) => (
                        <Row key={l.id} lot={l} />
                      ))}
                    </ul>
                  )}
                </Paged>
              </Section>
            ))}
          {ready && found.length > 0 && (
            <p className="border-t py-4 text-muted-foreground text-xs">
              Lúc bán không ghi số lô, nên không tra được khách nào đã mua.
            </p>
          )}
        </div>
      </SheetContent>
    </Sheet>
  )
}

const Row = ({ lot: l }: { lot: StockLotView }) => (
  <li className="grid grid-cols-[auto_minmax(0,1fr)_auto] gap-x-3 py-3">
    <FoodTile kind="stock" name={l.name} photoId={l.photoId} quiet={l.left <= 0} />
    <div className="min-w-0">
      <p className="break-words font-normal">{l.name}</p>
      <p className="break-words text-xs tabular-nums">
        Lô <b className="font-medium">{l.lot}</b>,{' '}
        <span className="whitespace-nowrap">hạn {formatDay(l.expiresOn)}</span>
      </p>
      <p className="mt-1 flex flex-wrap gap-x-3 gap-y-0.5 text-muted-foreground text-xs">
        <Meta icon={Store} label="ở">
          {l.storeName}
        </Meta>
        {l.from && (
          <Meta icon={Truck} label="từ">
            {l.from}
          </Meta>
        )}
        <Meta icon={Clock} label="lúc">
          {formatDateTime(l.notedAt)}
        </Meta>
      </p>
    </div>
    <p className="text-right font-medium tabular-nums">
      {l.removed ? 'Đã bỏ' : formatQuantity(l.left, l.unit)}
      <span className="block font-normal text-muted-foreground text-xs">
        lúc ghi {formatQuantity(l.quantity, l.unit)}
      </span>
    </p>
  </li>
)
