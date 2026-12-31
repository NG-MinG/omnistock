import {
  ArrowDownToLine,
  ArrowLeftRight,
  ArrowUpFromLine,
  CalendarDays,
  CircleX,
  Hourglass,
  MessageSquareText,
  Printer,
  TriangleAlert,
  Truck,
  Undo2,
  User,
} from 'lucide-react'
import { useState } from 'react'
import {
  putStockTransferCancellation,
  type StockLevelView,
  type StockTransferLineView,
  type StockTransferView,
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
import { OlderRows } from '@/components/older-rows'
import { LoadError, LoadingPage } from '@/components/page-states'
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
import { usePrinting } from '@/features/printing/printing'
import { TransferSlip } from '@/features/printing/slips'
import { formatDateTime, searchKey } from '@/lib/format'
import { formatQuantity, signed } from '@/lib/quantity'
import { say } from '@/lib/wording'
import { can } from '@/session/rights'
import { useTenant } from '@/session/tenant'
import { useStockTransfers } from './batched'
import { TransferReceipt } from './transfer-editor'

type Show = 'ALL' | 'IN' | 'OUT'
const DAY = 24 * 3_600_000

export function Transfers({ store, items }: { store: StoreView; items: StockLevelView[] }) {
  const { query, rows: all } = useStockTransfers(store.id)
  const [find, setFind] = useState('')
  const [show, setShow] = useState<Show>('ALL')
  const [openedId, setOpenedId] = useState<string>()
  if (query.isPending) return <LoadingPage shape="rows" />
  if (!all) {
    return <LoadError error={query.error} retry={() => void query.refetch()} />
  }
  if (all.length === 0) {
    return <EmptyState icon={ArrowLeftRight} title="Chưa chuyển hàng lần nào." />
  }
  const arriving = (t: StockTransferView) => t.toStoreId === store.id
  const place = (t: StockTransferView) => (arriving(t) ? `Từ ${t.fromStore}` : `Đến ${t.toStore}`)
  const icon = (t: StockTransferView) => (arriving(t) ? ArrowDownToLine : ArrowUpFromLine)
  const key = searchKey(find)
  const shown = all.filter(
    (t) =>
      (show === 'ALL' || arriving(t) === (show === 'IN')) &&
      [place(t), t.sentBy, t.note ?? '', ...t.lines.map((l) => l.name)].some((text) =>
        searchKey(text).includes(key),
      ),
  )
  const opened = all.find((t) => t.id === openedId)
  const close = () => setOpenedId(undefined)
  const name = (t: StockTransferView) => (
    <button type="button" className={ROW_LINK} title={place(t)} onClick={() => setOpenedId(t.id)}>
      {place(t)}
    </button>
  )
  const columns: Column<StockTransferView>[] = [
    {
      key: 'place',
      label: say('Cửa hàng'),
      sort: place,
      cell: (t) => (
        <span className="flex max-w-72 items-center gap-2.5">
          <IconTile icon={icon(t)} quiet={t.status !== 'SENT'} />
          {name(t)}
        </span>
      ),
    },
    {
      key: 'lines',
      label: 'Hàng',
      cell: (t) => (
        <span className="block max-w-72 truncate" title={goods(t)}>
          {goods(t)}
        </span>
      ),
    },
    {
      key: 'by',
      label: 'Người gửi',
      extra: true,
      sort: (t) => t.sentBy,
      cell: (t) => <span className="block max-w-36 truncate">{t.sentBy}</span>,
    },
    {
      key: 'at',
      label: 'Gửi lúc',
      number: true,
      sort: (t) => Date.parse(t.sentAt),
      cell: (t) => formatDateTime(t.sentAt),
    },
    { key: 'status', label: 'Trạng thái', cell: (t) => <Status transfer={t} /> },
  ]
  return (
    <>
      <ListToolbar
        total={all.length}
        search={{ label: 'Tìm phiếu chuyển', value: find, onChange: setFind }}
        filters={[
          { key: 'ALL', label: 'Tất cả', count: all.length },
          {
            key: 'IN',
            label: 'Chuyển đến',
            icon: ArrowDownToLine,
            count: all.filter(arriving).length,
          },
          {
            key: 'OUT',
            label: 'Chuyển đi',
            icon: ArrowUpFromLine,
            count: all.filter((t) => !arriving(t)).length,
          },
        ]}
        filter={show}
        onFilter={setShow}
      />
      {shown.length === 0 && (
        <NothingFound
          onClear={() => {
            setFind('')
            setShow('ALL')
          }}
        />
      )}
      <DataTable
        filter={`${show}|${find}`}
        label="Phiếu chuyển kho"
        named
        columns={columns}
        groups={[
          {
            key: 'waiting',
            title: 'Chờ nhận',
            icon: Hourglass,
            rows: shown.filter((t) => t.status === 'SENT' && arriving(t)),
          },
          {
            key: 'moving',
            title: 'Đang đi',
            icon: Truck,
            rows: shown.filter((t) => t.status === 'SENT' && !arriving(t)),
          },
          {
            key: 'done',
            title: 'Đã xong',
            icon: CalendarDays,
            rows: shown.filter((t) => t.status !== 'SENT'),
          },
        ]}
        phone={(t) => (
          <div className="flex items-center gap-3">
            <IconTile icon={icon(t)} quiet={t.status !== 'SENT'} />
            <span className="min-w-0 flex-1">
              {name(t)}
              <span className="block truncate text-muted-foreground text-xs">{goods(t)}</span>
            </span>
            <Status transfer={t} />
          </div>
        )}
      />
      <OlderRows query={query} loaded={all.length} />
      {opened?.canReceive && (
        <TransferReceipt
          key={opened.id}
          store={store}
          items={items}
          transfer={opened}
          onClose={close}
        />
      )}
      {opened && !opened.canReceive && (
        <TransferSheet store={store} title={place(opened)} transfer={opened} onClose={close} />
      )}
    </>
  )
}

/** Người sắp đếm không được biết số đã gửi, nên có khi chỉ có tên hàng. */
function goods({ lines: [first, ...rest] }: StockTransferView) {
  if (!first) return ''
  const amount = first.received ?? first.sent
  const text = amount == null ? first.name : `${first.name} ${formatQuantity(amount, first.unit)}`
  return rest.length > 0 ? `${text}, và ${rest.length} thứ khác` : text
}

const gapOf = (l: StockTransferLineView) =>
  l.sent == null || l.received == null ? 0 : l.received - l.sent

function Status({ transfer: t }: { transfer: StockTransferView }) {
  if (t.status === 'CANCELLED') {
    return (
      <StatusPill tone="gone" icon={CircleX}>
        Đã hủy
      </StatusPill>
    )
  }
  if (t.status === 'RECEIVED') {
    const wrong = t.lines.filter((l) => gapOf(l) !== 0).length
    return wrong > 0 ? (
      <StatusPill tone="attention" icon={TriangleAlert}>
        {`Lệch ${wrong} thứ`}
      </StatusPill>
    ) : null
  }
  return Date.now() - Date.parse(t.sentAt) > DAY ? (
    <StatusPill tone="attention" icon={TriangleAlert}>
      Quá 1 ngày
    </StatusPill>
  ) : null
}

function TransferSheet(props: {
  store: StoreView
  title: string
  transfer: StockTransferView
  onClose: () => void
}) {
  const { store, transfer: t, onClose } = props
  const [cancelling, setCancelling] = useState(false)
  const printing = usePrinting()
  const prints = can(useTenant(), 'STOCK_IN')
  return (
    <Sheet open onOpenChange={(open) => !open && onClose()}>
      <SheetContent>
        <SheetHeader className="border-b">
          <SheetTitle className="pr-8">{props.title}</SheetTitle>
          <SheetDescription>
            {t.sentBy}, {formatDateTime(t.sentAt)}
          </SheetDescription>
        </SheetHeader>
        <div className="grid flex-1 content-start gap-3 overflow-y-auto px-4 py-3">
          <p className="empty:hidden">
            <Status transfer={t} />
          </p>
          {t.closedBy && t.closedAt && (
            <p>
              <Meta icon={User} label={t.status === 'RECEIVED' ? 'Người nhận' : 'Người hủy'}>
                {`${t.status === 'RECEIVED' ? 'Nhận' : 'Hủy'}: ${t.closedBy}, ${formatDateTime(t.closedAt)}`}
              </Meta>
            </p>
          )}
          {t.note && (
            <p>
              <Meta icon={MessageSquareText} label="Ghi chú">
                {t.note}
              </Meta>
            </p>
          )}
          <ul className="divide-y">
            {t.lines.map((l) => (
              <li key={l.stockItemId} className="flex min-h-13 items-center gap-2.5 py-1.5">
                <FoodTile kind="stock" size="sm" name={l.name} photoId={l.photoId} />
                <ItemName className="min-w-0 flex-1" name={l.name} />
                <span className="grid shrink-0 justify-items-end tabular-nums">
                  <Amounts line={l} />
                </span>
              </li>
            ))}
          </ul>
        </div>
        {(t.canCancel || prints) && (
          <SheetFooter className="border-t">
            {prints && (
              <Button
                variant="secondary"
                disabled={printing.busy}
                onClick={() =>
                  void printing.print({
                    store,
                    kind: 'STOCK',
                    documentId: t.id,
                    body: () => <TransferSlip transfer={t} />,
                  })
                }
              >
                <Printer aria-hidden />
                In phiếu
              </Button>
            )}
            {t.canCancel && (
              <Button variant="secondary" onClick={() => setCancelling(true)}>
                <Undo2 aria-hidden />
                Hủy, đưa hàng về kho
              </Button>
            )}
          </SheetFooter>
        )}
        {cancelling && (
          <ActionDialog
            title={`Hủy phiếu chuyển đến ${t.toStore}?`}
            description="Chỉ hủy khi hàng còn ở đây. Tồn kho được cộng lại đủ số đã gửi."
            submitLabel="Hủy phiếu chuyển"
            onSubmit={async () => {
              await putStockTransferCancellation(store.id, t.id)
              return undefined
            }}
            onClose={() => setCancelling(false)}
          />
        )}
      </SheetContent>
    </Sheet>
  )
}

function Amounts({ line: l }: { line: StockTransferLineView }) {
  const gap = gapOf(l)
  const main = l.received ?? l.sent
  return (
    <>
      {main != null && <span className="font-medium">{formatQuantity(main, l.unit)}</span>}
      {gap !== 0 && l.sent != null && (
        <span className="font-normal text-warn-ink text-xs">
          gửi {formatQuantity(l.sent, l.unit)}, lệch {signed(gap, l.unit)}
        </span>
      )}
    </>
  )
}
