import { Link } from '@tanstack/react-router'
import { FileText, ScanBarcode } from 'lucide-react'
import { useState } from 'react'
import { type QuoteEntry, type StoreView, useListQuotes } from '@/api/generated/api'
import { type Column, DataTable, ROW_LINK } from '@/components/data-table'
import { EmptyState } from '@/components/empty-state'
import { ListToolbar, NothingFound } from '@/components/list-toolbar'
import { PageHeader } from '@/components/page-header'
import { LoadError, LoadingPage } from '@/components/page-states'
import { buttonVariants } from '@/components/ui/button'
import { formatDate, formatDay, formatVnd, searchKey } from '@/lib/format'
import { useTenant } from '@/session/tenant'
import { DeliveredBar, QuoteStatePill } from './quote-state'

type Show = 'ALL' | 'WAITING' | 'PARTLY' | 'EXPIRED' | 'ENDED'
const FILTERS: { key: Show; label: string; test: (q: QuoteEntry) => boolean }[] = [
  { key: 'ALL', label: 'Tất cả', test: () => true },
  { key: 'WAITING', label: 'Chưa giao', test: (q) => q.state === 'WAITING' },
  { key: 'PARTLY', label: 'Đang giao', test: (q) => q.state === 'PARTLY' },
  { key: 'EXPIRED', label: 'Quá hạn', test: (q) => q.state === 'EXPIRED' },
  { key: 'ENDED', label: 'Xong', test: (q) => q.state === 'DONE' || q.state === 'CLOSED' },
]

/** Báo giá đã lập, mới nhất trước. */
export function QuotesPage({ store }: { store: StoreView }) {
  const tenant = useTenant()
  const quotes = useListQuotes(store.id, { query: { refetchInterval: 60_000 } })
  const [show, setShow] = useState<Show>('ALL')
  const [find, setFind] = useState('')
  if (quotes.isPending) return <LoadingPage shape="list" />
  if (!quotes.data) return <LoadError error={quotes.error} retry={() => void quotes.refetch()} />
  const all = quotes.data
  const key = searchKey(find.trim())
  const rows = all
    .filter(FILTERS.find((f) => f.key === show)?.test ?? (() => true))
    .filter((q) =>
      [q.title, q.customerName ?? '', `${q.number}`].some((t) => searchKey(t).includes(key)),
    )
  const who = (q: QuoteEntry) => [`Số ${q.number}`, q.customerName].filter(Boolean).join(', ')
  const name = (q: QuoteEntry) => (
    <Link
      to="/shops/$tenantId/quotes/$quoteId"
      params={{ tenantId: tenant.id, quoteId: q.id }}
      search={{ store: store.id }}
      className={ROW_LINK}
      title={q.title}
    >
      {q.title}
    </Link>
  )
  const columns: Column<QuoteEntry>[] = [
    {
      key: 'title',
      label: 'Báo giá',
      sort: (q) => q.title,
      cell: (q) => (
        <span className="block max-w-72">
          {name(q)}
          <span className="block truncate text-muted-foreground text-xs" title={who(q)}>
            {who(q)}
          </span>
        </span>
      ),
    },
    { key: 'state', label: 'Trạng thái', cell: (q) => <QuoteStatePill state={q.state} /> },
    { key: 'made', label: 'Lập ngày', extra: true, cell: (q) => formatDate(q.createdAt) },
    {
      key: 'until',
      label: 'Giữ giá đến',
      sort: (q) => q.validUntil,
      cell: (q) => <span className="tabular-nums">{formatDay(q.validUntil)}</span>,
    },
    {
      key: 'delivered',
      label: 'Đã giao',
      number: true,
      sort: (q) => q.delivered,
      cell: (q) => (
        <span className="ml-auto grid w-32 gap-1.5">
          {formatVnd(q.delivered)}
          <DeliveredBar delivered={q.delivered} total={q.total} />
        </span>
      ),
    },
    {
      key: 'total',
      label: 'Giá trị',
      number: true,
      sort: (q) => q.total,
      cell: (q) => <span className="font-medium">{formatVnd(q.total)}</span>,
    },
  ]
  const make = (
    <Link
      to="/shops/$tenantId/counter"
      params={{ tenantId: tenant.id }}
      search={{ store: store.id }}
      className={buttonVariants()}
    >
      <ScanBarcode aria-hidden />
      Chọn hàng ở Quầy
    </Link>
  )
  return (
    <>
      <PageHeader
        title="Báo giá"
        hint="Báo giá không trừ kho và chưa phải doanh thu. Mỗi chuyến giao là một đơn riêng theo giá đã hứa."
      />
      {all.length === 0 ? (
        <EmptyState
          icon={FileText}
          title="Chưa có báo giá nào."
          detail="Chọn hàng ở Quầy, mở nút … cạnh nút thu, bấm Lập báo giá."
          action={make}
        />
      ) : (
        <ListToolbar
          total={all.length}
          search={{ label: 'Tìm công trình, khách, số', value: find, onChange: setFind }}
          filters={FILTERS.map((f) => ({ ...f, count: all.filter(f.test).length }))}
          filter={show}
          onFilter={setShow}
        />
      )}
      {all.length > 0 && rows.length === 0 && (
        <NothingFound
          onClear={() => {
            setFind('')
            setShow('ALL')
          }}
        />
      )}
      {rows.length > 0 && (
        <DataTable
          label="Báo giá"
          filter={`${show}${find}`}
          columns={columns}
          groups={[{ key: 'all', title: 'Báo giá', rows }]}
          phone={(q) => (
            <div className="flex items-center gap-3">
              <span className="min-w-0 flex-1">
                {name(q)}
                <span className="block truncate text-muted-foreground text-xs">{who(q)}</span>
              </span>
              <span className="grid shrink-0 justify-items-end gap-1">
                <span className="font-medium tabular-nums">{formatVnd(q.total)}</span>
                <QuoteStatePill state={q.state} />
              </span>
            </div>
          )}
        />
      )}
    </>
  )
}
