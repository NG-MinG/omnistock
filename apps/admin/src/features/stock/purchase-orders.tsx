import {
  ArrowDownToLine,
  CircleCheck,
  CircleX,
  ClipboardList,
  Copy,
  Hourglass,
  MessageSquareText,
} from 'lucide-react'
import { useState } from 'react'
import {
  type PurchaseOrderView,
  putPurchaseCancellation,
  type StoreView,
} from '@/api/generated/api'
import { ActionDialog } from '@/components/action-dialog'
import { type Column, DataTable, ROW_LINK } from '@/components/data-table'
import { EmptyState } from '@/components/empty-state'
import { FoodTile } from '@/components/food-tile'
import { IconTile } from '@/components/icon-tile'
import { ItemName } from '@/components/item-name'
import { ListToolbar, NothingFound } from '@/components/list-toolbar'
import { Meta } from '@/components/meta'
import { MoreMenu } from '@/components/more-menu'
import { StatusPill } from '@/components/status-pill'
import { Button } from '@/components/ui/button'
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet'
import { toast } from '@/components/ui/toast'
import { formatDateTime, formatVnd, searchKey } from '@/lib/format'
import { formatQuantity } from '@/lib/quantity'
import { summary } from './documents'

type Show = 'OPEN' | 'ALL'
type Props = {
  store: StoreView
  orders: PurchaseOrderView[]
  onAdd: (() => void) | undefined
  onReceive: ((order: PurchaseOrderView) => void) | undefined
}

export function PurchaseOrders({ store, orders, onAdd, onReceive }: Props) {
  const [find, setFind] = useState('')
  const [show, setShow] = useState<Show>('ALL')
  const [openedId, setOpenedId] = useState<string | null>(null)
  const [cancelling, setCancelling] = useState<PurchaseOrderView | null>(null)
  if (orders.length === 0) {
    return (
      <EmptyState
        icon={ClipboardList}
        title="Chưa đặt hàng lần nào."
        detail="Đặt ở đây thì lúc nhận biết ngay thiếu bao nhiêu và giá đã hẹn."
        action={onAdd && <Button onClick={onAdd}>Đặt hàng</Button>}
      />
    )
  }
  const opened = orders.find((o) => o.id === openedId)
  const fits = (o: PurchaseOrderView, by: Show) => by === 'ALL' || o.status === by
  const key = searchKey(find)
  const shown = orders.filter(
    (o) =>
      fits(o, show) &&
      [o.supplier, ...o.lines.map((l) => l.name)].some((t) => searchKey(t).includes(key)),
  )
  const columns: Column<PurchaseOrderView>[] = [
    {
      key: 'supplier',
      label: 'Đặt của',
      sort: (o) => o.supplier,
      cell: (o) => (
        <span className="flex max-w-72 items-center gap-2.5">
          <IconTile icon={ClipboardList} quiet={o.status !== 'OPEN'} />
          <button
            type="button"
            className={ROW_LINK}
            title={o.supplier}
            onClick={() => setOpenedId(o.id)}
          >
            {o.supplier}
          </button>
        </span>
      ),
    },
    {
      key: 'lines',
      label: 'Hàng',
      cell: (o) => (
        <span className="block max-w-80 truncate" title={summary(o)}>
          {summary(o)}
        </span>
      ),
    },
    {
      key: 'at',
      label: 'Đặt lúc',
      number: true,
      sort: (o) => Date.parse(o.createdAt),
      cell: (o) => formatDateTime(o.createdAt),
    },
    {
      key: 'total',
      label: 'Dự kiến',
      number: true,
      extra: true,
      sort: (o) => o.total ?? -1,
      cell: (o) => o.total != null && formatVnd(o.total),
    },
    { key: 'status', label: 'Trạng thái', cell: (o) => <Status order={o} /> },
  ]
  return (
    <>
      <ListToolbar
        total={orders.length}
        search={{ label: 'Tìm trong đơn đặt', value: find, onChange: setFind }}
        filters={(
          [
            ['ALL', 'Tất cả'],
            ['OPEN', 'Chờ nhận'],
          ] as const
        ).map(([k, label]) => ({ key: k, label, count: orders.filter((o) => fits(o, k)).length }))}
        filter={show}
        onFilter={setShow}
      />
      {shown.length === 0 ? (
        <NothingFound
          onClear={() => {
            setFind('')
            setShow('ALL')
          }}
        />
      ) : (
        <DataTable
          filter={`${show}|${find}`}
          label="Đơn đặt hàng"
          columns={columns}
          groups={[{ key: 'all', title: 'Đơn đặt hàng', rows: shown }]}
          phone={(o) => (
            <div className="flex items-center gap-3">
              <IconTile icon={ClipboardList} quiet={o.status !== 'OPEN'} />
              <span className="min-w-0 flex-1">
                <button type="button" className={ROW_LINK} onClick={() => setOpenedId(o.id)}>
                  {o.supplier}
                </button>
                <span className="block truncate text-muted-foreground text-xs">{summary(o)}</span>
              </span>
              <Status order={o} />
            </div>
          )}
        />
      )}
      {opened && !cancelling && (
        <Sheet open onOpenChange={(open) => !open && setOpenedId(null)}>
          <SheetContent>
            <SheetHeader className="border-b">
              <SheetTitle className="break-words pr-8">{opened.supplier}</SheetTitle>
              <SheetDescription>
                {opened.createdBy}, {formatDateTime(opened.createdAt)}
              </SheetDescription>
            </SheetHeader>
            {/* biome-ignore lint/a11y/noNoninteractiveTabindex: vùng cuộn phải tới được bằng bàn phím */}
            <div tabIndex={0} className="flex-1 overflow-y-auto px-4 pb-4 outline-none">
              <p>
                <Status order={opened} />
              </p>
              {opened.note && (
                <p className="pt-3">
                  <Meta icon={MessageSquareText} label="Ghi chú">
                    {opened.note}
                  </Meta>
                </p>
              )}
              <ul className="divide-y pt-1">
                {opened.lines.map((l) => (
                  <li key={l.stockItemId} className="flex items-center gap-3 py-2.5">
                    <FoodTile kind="stock" size="sm" name={l.name} photoId={l.photoId} />
                    <span className="min-w-0 flex-1">
                      <ItemName className="font-normal" name={l.name} />
                      {l.amount != null && (
                        <span className="block text-muted-foreground text-xs tabular-nums">
                          {formatVnd(l.amount)}
                        </span>
                      )}
                    </span>
                    <span className="shrink-0 font-medium tabular-nums">
                      {formatQuantity(l.quantity, l.unit)}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
            {opened.status === 'OPEN' && (
              <SheetFooter className="flex-row border-t">
                {onReceive && (
                  <Button className="flex-1" onClick={() => onReceive(opened)}>
                    <ArrowDownToLine aria-hidden />
                    Nhận hàng
                  </Button>
                )}
                <MoreMenu
                  items={[
                    { label: 'Chép để gửi Zalo', icon: Copy, onClick: () => void copy(opened) },
                    { label: 'Hủy đơn', icon: CircleX, onClick: () => setCancelling(opened) },
                  ]}
                />
              </SheetFooter>
            )}
          </SheetContent>
        </Sheet>
      )}
      {cancelling && (
        <ActionDialog
          title={`Hủy đơn đặt ${cancelling.supplier}?`}
          description="Phần mềm không báo cho nhà cung cấp, bạn cần gọi họ."
          submitLabel="Hủy đơn đặt"
          onClose={() => setCancelling(null)}
          onSubmit={async () => {
            await putPurchaseCancellation(store.id, cancelling.id)
            return undefined
          }}
        />
      )}
    </>
  )
}

/** Không kèm giá: đây là danh sách hàng cần giao. */
export const orderText = (o: PurchaseOrderView) =>
  [
    ...o.lines.map((l) => `- ${l.name}: ${formatQuantity(l.quantity, l.unit)}`),
    ...(o.note ? [o.note] : []),
  ].join('\n')

async function copy(order: PurchaseOrderView) {
  try {
    await navigator.clipboard.writeText(orderText(order))
    toast.add({ type: 'success', title: 'Đã chép, dán vào Zalo để gửi' })
  } catch {
    toast.add({ type: 'error', title: 'Trình duyệt không cho chép' })
  }
}

function Status({ order }: { order: PurchaseOrderView }) {
  if (order.status === 'OPEN') {
    return (
      <StatusPill tone="attention" icon={Hourglass}>
        Chờ nhận
      </StatusPill>
    )
  }
  return order.status === 'RECEIVED' ? (
    <StatusPill tone="plain" icon={CircleCheck}>
      Đã nhận
    </StatusPill>
  ) : (
    <StatusPill tone="gone" icon={CircleX}>
      Đã hủy
    </StatusPill>
  )
}
