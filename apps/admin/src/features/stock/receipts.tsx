import { Hourglass, ReceiptText, Undo2 } from 'lucide-react'
import { useState } from 'react'
import type { StockDocumentView, StoreView, SupplierDebtView } from '@/api/generated/api'
import { type Column, DataTable, ROW_LINK } from '@/components/data-table'
import { EmptyState } from '@/components/empty-state'
import { IconTile } from '@/components/icon-tile'
import { ListToolbar, NothingFound } from '@/components/list-toolbar'
import { StatusPill } from '@/components/status-pill'
import { formatTime, formatVnd, searchKey } from '@/lib/format'
import { BillEditor } from './bill-editor'
import { byDay, summary } from './documents'

type Show = 'ALL' | 'WAITING' | 'RETURN'
const FITS: Record<Show, (d: StockDocumentView) => boolean> = {
  ALL: () => true,
  WAITING: (d) => d.needsBill,
  RETURN: (d) => d.reason === 'RETURNED',
}

/** Phiếu mang tiền: hàng mua về và hàng đã trả lại. */
export const hasMoney = (d: StockDocumentView) =>
  d.status === 'APPROVED' && (d.kind === 'RECEIPT' || d.reason === 'RETURNED')

const title = (d: StockDocumentView) => d.supplier ?? 'Mua lẻ'

type Props = { store: StoreView; documents: StockDocumentView[]; suppliers: SupplierDebtView[] }

export function Receipts({ store, documents, suppliers }: Props) {
  const [find, setFind] = useState('')
  const [show, setShow] = useState<Show>('ALL')
  const [opened, setOpened] = useState<StockDocumentView | null>(null)
  if (documents.length === 0) {
    return (
      <EmptyState
        icon={ReceiptText}
        title="Chưa nhập hàng lần nào."
        detail="Hàng về thì bấm Nhận hàng, rồi ghi giá theo giấy giao."
      />
    )
  }
  const key = searchKey(find)
  const shown = documents.filter(
    (d) =>
      FITS[show](d) &&
      [title(d), ...d.lines.map((l) => l.name)].some((t) => searchKey(t).includes(key)),
  )
  const columns: Column<StockDocumentView>[] = [
    {
      key: 'supplier',
      label: 'Lấy từ',
      sort: title,
      cell: (d) => (
        <span className="flex max-w-72 items-center gap-2.5">
          <IconTile icon={d.kind === 'ISSUE' ? Undo2 : ReceiptText} quiet={!d.needsBill} />
          <button type="button" className={ROW_LINK} title={title(d)} onClick={() => setOpened(d)}>
            {title(d)}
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
      key: 'by',
      label: 'Người nhận',
      extra: true,
      sort: (d) => d.createdBy,
      cell: (d) => <span className="block max-w-36 truncate">{d.createdBy}</span>,
    },
    {
      key: 'at',
      label: 'Lúc',
      number: true,
      sort: (d) => Date.parse(d.createdAt),
      cell: (d) => formatTime(d.createdAt),
    },
    {
      key: 'total',
      label: 'Tiền hàng',
      number: true,
      sort: (d) => d.total ?? -1,
      cell: (d) => <Total document={d} />,
    },
  ]
  return (
    <>
      <ListToolbar
        total={documents.length}
        search={{ label: 'Tìm hàng, nơi bán', value: find, onChange: setFind }}
        filters={(
          [
            ['ALL', 'Tất cả'],
            ['WAITING', 'Chờ ghi giá'],
            ['RETURN', 'Trả hàng'],
          ] as const
        ).map(([k, label]) => ({ key: k, label, count: documents.filter(FITS[k]).length }))}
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
          label="Phiếu nhập"
          columns={columns}
          groups={byDay(shown)}
          phone={(d) => (
            <div className="flex items-center gap-3">
              <IconTile icon={d.kind === 'ISSUE' ? Undo2 : ReceiptText} quiet={!d.needsBill} />
              <span className="min-w-0 flex-1">
                <button type="button" className={ROW_LINK} onClick={() => setOpened(d)}>
                  {title(d)}
                </button>
                <span className="block truncate text-muted-foreground text-xs">{summary(d)}</span>
              </span>
              <span className="shrink-0 tabular-nums">
                <Total document={d} />
              </span>
            </div>
          )}
        />
      )}
      {opened && (
        <BillEditor
          store={store}
          document={opened}
          suppliers={suppliers}
          onClose={() => setOpened(null)}
        />
      )}
    </>
  )
}

function Total({ document: d }: { document: StockDocumentView }) {
  if (d.needsBill) {
    return (
      <StatusPill tone="attention" icon={Hourglass}>
        Chờ ghi giá
      </StatusPill>
    )
  }
  return (
    <span className="font-medium">
      {d.kind === 'ISSUE' && '−'}
      {formatVnd(d.total ?? 0)}
    </span>
  )
}
