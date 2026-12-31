import {
  ArrowDown,
  ArrowUp,
  CalendarDays,
  Camera,
  Check,
  CircleX,
  ClipboardList,
  Hourglass,
  MessageSquareText,
  Printer,
  Truck,
} from 'lucide-react'
import { useState } from 'react'
import type {
  StockDocumentLineView,
  StockDocumentView,
  StockDocumentViewKind,
  StoreView,
} from '@/api/generated/api'
import { type Column, DataTable, type Group, ROW_LINK } from '@/components/data-table'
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
import { StockSlip } from '@/features/printing/slips'
import { formatDate, formatDateTime, formatTime, searchKey } from '@/lib/format'
import { formatQuantity } from '@/lib/quantity'
import { can } from '@/session/rights'
import { useTenant } from '@/session/tenant'
import { useStockDocuments } from './batched'
import { DocumentPhoto } from './document-photo'
import { DOCUMENT_ICON, DOCUMENT_KIND, ISSUE_REASONS } from './labels'

type Show = 'ALL' | 'PENDING' | StockDocumentViewKind

export function Documents({ store }: { store: StoreView }) {
  const { query, rows: all } = useStockDocuments(store.id)
  const tenant = useTenant()
  const printing = usePrinting()
  const [find, setFind] = useState('')
  const [show, setShow] = useState<Show>('ALL')
  const [by, setBy] = useState('')
  const [opened, setOpened] = useState<StockDocumentView | null>(null)
  if (query.isPending) return <LoadingPage shape="rows" />
  if (!all) {
    return <LoadError error={query.error} retry={() => void query.refetch()} />
  }
  if (all.length === 0) {
    return <EmptyState icon={ClipboardList} title="Chưa có phiếu nào." />
  }
  const fits = (d: StockDocumentView, by: Show) =>
    by === 'ALL' || (by === 'PENDING' ? d.status === by : d.kind === by)
  const count = (by: Show) => all.filter((d) => fits(d, by)).length
  const key = searchKey(find)
  const shown = all.filter(
    (d) =>
      fits(d, show) &&
      (!by || d.createdBy === by) &&
      [d.createdBy, d.note ?? '', d.supplier ?? '', ...d.lines.map((l) => l.name)].some((t) =>
        searchKey(t).includes(key),
      ),
  )
  const people = [...new Set(all.map((d) => d.createdBy))].sort((a, b) => a.localeCompare(b, 'vi'))
  const columns: Column<StockDocumentView>[] = [
    {
      key: 'kind',
      label: 'Phiếu',
      sort: documentTitle,
      cell: (d) => (
        <span className="flex items-center gap-2.5">
          <IconTile icon={DOCUMENT_ICON[d.kind]} quiet={d.status === 'REJECTED'} />
          <button type="button" className={ROW_LINK} onClick={() => setOpened(d)}>
            {documentTitle(d)}
          </button>
        </span>
      ),
    },
    {
      key: 'lines',
      label: 'Hàng',
      cell: (d) => (
        <span className="block max-w-80 truncate" title={summary(d)}>
          {summary(d)}
        </span>
      ),
    },
    {
      key: 'photo',
      label: 'Ảnh',
      extra: true,
      cell: (d) =>
        d.photoId && (
          <>
            <Camera aria-hidden className="size-5 text-muted-foreground" />
            <span className="sr-only">Có ảnh</span>
          </>
        ),
    },
    {
      key: 'by',
      label: 'Người lập',
      sort: (d) => d.createdBy,
      cell: (d) => (
        <span className="block max-w-36 truncate" title={d.createdBy}>
          {d.createdBy}
        </span>
      ),
    },
    {
      key: 'at',
      label: 'Lúc',
      number: true,
      sort: (d) => Date.parse(d.createdAt),
      cell: (d) => formatTime(d.createdAt),
    },
    { key: 'status', label: 'Trạng thái', cell: status },
  ]
  return (
    <>
      <ListToolbar
        total={all.length}
        search={{ label: 'Tìm trong phiếu', value: find, onChange: setFind }}
        filters={[
          { key: 'ALL', label: 'Tất cả', count: all.length },
          { key: 'PENDING', label: 'Chờ duyệt', icon: Hourglass, count: count('PENDING') },
          ...(['ISSUE', 'RECEIPT', 'COUNT'] as const).map((kind) => ({
            key: kind,
            label: DOCUMENT_KIND[kind],
            icon: DOCUMENT_ICON[kind],
            count: count(kind),
          })),
        ]}
        filter={show}
        onFilter={setShow}
        {...(people.length > 1 && {
          selects: [
            {
              label: 'Người lập',
              value: by,
              options: [
                { key: '', label: 'Mọi người lập' },
                ...people.map((p) => ({ key: p, label: p })),
              ],
              onChange: setBy,
            },
          ],
        })}
      />
      {shown.length === 0 ? (
        <NothingFound
          onClear={() => {
            setFind('')
            setShow('ALL')
            setBy('')
          }}
        />
      ) : (
        <DataTable
          filter={`${show}|${by}|${find}`}
          label="Phiếu kho"
          columns={columns}
          groups={byDay(shown)}
          phone={(d) => (
            <div className="flex items-center gap-3">
              <IconTile icon={DOCUMENT_ICON[d.kind]} quiet={d.status === 'REJECTED'} />
              <span className="min-w-0 flex-1">
                <button type="button" className={ROW_LINK} onClick={() => setOpened(d)}>
                  {documentTitle(d)}
                </button>
                <span className="block truncate text-muted-foreground text-xs">{summary(d)}</span>
              </span>
              {status(d) ?? <span className="tabular-nums">{formatTime(d.createdAt)}</span>}
            </div>
          )}
        />
      )}
      <OlderRows query={query} loaded={all.length} />
      {opened && (
        <Sheet open onOpenChange={(open) => !open && setOpened(null)}>
          <SheetContent>
            <SheetHeader className="border-b">
              <SheetTitle className="pr-8">{documentTitle(opened)}</SheetTitle>
              <SheetDescription>
                {opened.createdBy}, {formatDateTime(opened.createdAt)}
              </SheetDescription>
            </SheetHeader>
            <div className="grid content-start gap-3 overflow-y-auto px-4 pb-4">
              <p className="empty:hidden">{status(opened)}</p>
              {opened.supplier && (
                <p>
                  <Meta icon={Truck} label="Nhà cung cấp">
                    {opened.supplier}
                  </Meta>
                </p>
              )}
              {opened.note && (
                <p>
                  <Meta icon={MessageSquareText} label="Ghi chú">
                    {opened.note}
                  </Meta>
                </p>
              )}
              <DocumentPhoto storeId={store.id} document={opened} />
              <DocumentLines lines={opened.lines} />
            </div>
            {opened.status !== 'REJECTED' &&
              can(tenant, opened.kind === 'ISSUE' ? 'STOCK_OUT' : 'STOCK_IN') && (
                <SheetFooter className="border-t">
                  <Button
                    variant="secondary"
                    disabled={printing.busy}
                    onClick={() =>
                      void printing.print({
                        store,
                        kind: 'STOCK',
                        documentId: opened.id,
                        body: () => <StockSlip document={opened} />,
                      })
                    }
                  >
                    <Printer aria-hidden />
                    In phiếu
                  </Button>
                </SheetFooter>
              )}
          </SheetContent>
        </Sheet>
      )}
    </>
  )
}

type Goods = { lines: { name: string; quantity: number; unit: string }[] }

export const summary = (d: Goods) => {
  const [first, ...rest] = d.lines
  if (!first) return ''
  const text = `${first.name} ${formatQuantity(first.quantity, first.unit)}`
  return rest.length > 0 ? `${text}, và ${rest.length} thứ khác` : text
}

/** Phiếu đã có hiệu lực là chuyện thường nên không ghi nhãn. */
function status(d: StockDocumentView) {
  if (d.status === 'PENDING') {
    return (
      <StatusPill tone="attention" icon={Hourglass}>
        Chờ duyệt
      </StatusPill>
    )
  }
  if (d.status === 'REJECTED') {
    return (
      <StatusPill tone="gone" icon={CircleX}>
        Không duyệt
      </StatusPill>
    )
  }
  return null
}

export function byDay(documents: StockDocumentView[]): Group<StockDocumentView>[] {
  const days = new Map<string, StockDocumentView[]>()
  for (const d of documents) {
    const day = formatDate(d.createdAt)
    days.set(day, [...(days.get(day) ?? []), d])
  }
  return [...days].map(([day, rows]) => ({ key: day, title: day, icon: CalendarDays, rows }))
}

export const documentTitle = (d: StockDocumentView) =>
  d.reason ? `${DOCUMENT_KIND[d.kind]}: ${ISSUE_REASONS[d.reason]}` : DOCUMENT_KIND[d.kind]

/** Phiếu dài thì chỉ hiện vài dòng đầu. */
const SHORT = 6

/** Kiểm kê có số sổ thì nêu phần lệch, là thứ người duyệt cần nhìn. */
export function DocumentLines({ lines }: { lines: StockDocumentLineView[] }) {
  const [all, setAll] = useState(false)
  const shown = all || lines.length <= SHORT ? lines : lines.slice(0, SHORT - 1)
  return (
    <ul className="grid gap-2 py-1.5 sm:grid-cols-[repeat(auto-fill,minmax(15rem,1fr))]">
      {shown.map((l) => (
        <li
          key={l.stockItemId}
          className="flex min-h-13 min-w-0 items-center gap-2.5 rounded-lg bg-muted py-1.5 pr-3 pl-2"
        >
          <FoodTile kind="stock" size="sm" name={l.name} photoId={l.photoId} />
          <span className="min-w-0 flex-1">
            <ItemName className="text-xs" name={l.name} />
            <span className="block whitespace-nowrap font-medium tabular-nums">
              {l.book != null && (
                <span className="sr-only">Sổ {formatQuantity(l.book, l.unit)}, đếm </span>
              )}
              {formatQuantity(l.quantity, l.unit)}
            </span>
          </span>
          {l.book != null && (
            <span className="shrink-0" title={`Sổ ghi ${formatQuantity(l.book, l.unit)}`}>
              <Gap by={l.quantity - l.book} unit={l.unit} />
            </span>
          )}
        </li>
      ))}
      {shown.length < lines.length && (
        <li>
          <Button variant="ghost" className="w-full text-primary" onClick={() => setAll(true)}>
            Xem thêm {lines.length - shown.length}
          </Button>
        </li>
      )}
    </ul>
  )
}

function Gap({ by, unit }: { by: number; unit: string }) {
  if (by === 0) {
    return (
      <StatusPill tone="plain" icon={Check}>
        khớp
      </StatusPill>
    )
  }
  return (
    <StatusPill tone="attention" icon={by < 0 ? ArrowDown : ArrowUp}>
      {`${by < 0 ? 'thiếu' : 'thừa'} ${formatQuantity(Math.abs(by), unit)}`}
    </StatusPill>
  )
}
