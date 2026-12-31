import { Link } from '@tanstack/react-router'
import { Building2, Download, FileCheck, ReceiptText, UserRound } from 'lucide-react'
import { useState } from 'react'
import {
  exportInvoices,
  getListInvoicesQueryKey,
  getListMissingInvoicesQueryKey,
  type InvoiceSummary,
  type InvoiceView,
  listInvoices,
  listMissingInvoices,
  type MissingInvoice,
  type StoreView,
  useGetInvoiceSummary,
} from '@/api/generated/api'
import { type Column, DataTable, ROW_LINK } from '@/components/data-table'
import { EmptyState } from '@/components/empty-state'
import { Figure, Figures } from '@/components/figures'
import { IconTile } from '@/components/icon-tile'
import { ListToolbar } from '@/components/list-toolbar'
import { OlderRows } from '@/components/older-rows'
import { PageHeader } from '@/components/page-header'
import { LoadError, LoadingPage } from '@/components/page-states'
import { StatusPill } from '@/components/status-pill'
import { Tip } from '@/components/tip'
import { Button } from '@/components/ui/button'
import type { Period } from '@/features/reports/period'
import { PeriodPicker } from '@/features/reports/period-picker'
import { downloadCsv } from '@/lib/csv'
import { formatDay, formatVnd } from '@/lib/format'
import { useAction } from '@/lib/use-action'
import { useBatches } from '@/lib/use-batches'
import { useTenant } from '@/session/tenant'
import { invoiceRows } from './invoice-csv'
import { InvoiceDialog } from './invoice-dialog'
import { numberOf } from './labels'

export const INVOICE_LISTS = ['waiting', 'recorded', 'missing'] as const
export type InvoiceList = (typeof INVOICE_LISTS)[number]

type Props = {
  store: StoreView
  period: Period
  view: InvoiceList
  onView: (view: InvoiceList) => void
  onPeriod: (period: Period) => void
}

/** Đơn nào cần hóa đơn, đơn nào đã có số, đơn nào chưa ai hỏi tới. */
export function InvoicesPage({ store, period, view, onView, onPeriod }: Props) {
  const summary = useGetInvoiceSummary(store.id, period)
  return (
    <>
      <PageHeader
        title="Hóa đơn"
        hint="Omnistock chưa xuất hóa đơn. Bạn xuất ở phần mềm hóa đơn của cửa hàng, rồi ghi số vào đây để theo dõi."
        action={<PeriodPicker period={period} onPeriod={onPeriod} />}
      />
      {summary.isPending && <LoadingPage shape="figures" />}
      {summary.isError && !summary.data && (
        <LoadError error={summary.error} retry={() => void summary.refetch()} />
      )}
      {summary.data && (
        <Lists store={store} period={period} view={view} onView={onView} sum={summary.data} />
      )}
    </>
  )
}

function Lists(props: Omit<Props, 'onPeriod'> & { sum: InvoiceSummary }) {
  const { store, period, view, onView, sum } = props
  const { run, busy } = useAction()
  if (sum.sold.orders + sum.waiting + sum.recorded === 0) {
    return <EmptyState icon={FileCheck} title="Chưa bán đơn nào trong khoảng này." />
  }
  const download = () =>
    run('Chưa tải được bảng kê', async () => {
      const rows = await exportInvoices(store.id, period)
      downloadCsv(`hoa-don_${period.from}_${period.to}.csv`, invoiceRows(rows))
    })
  return (
    <>
      <Figures>
        <Figure label="Đã bán" note={`${sum.sold.orders} đơn`} main>
          {formatVnd(sum.sold.total)}
        </Figure>
        <Figure label="Có yêu cầu" note={`${sum.asked.orders} đơn`}>
          {formatVnd(sum.asked.total)}
        </Figure>
        <Figure label="Chưa có hóa đơn" note={`${sum.missing.orders} đơn`}>
          {formatVnd(sum.missing.total)}
        </Figure>
      </Figures>
      <ListToolbar
        total={1}
        filters={[
          { key: 'waiting', label: 'Chờ xuất', count: sum.waiting },
          { key: 'recorded', label: 'Đã ghi số', count: sum.recorded },
          { key: 'missing', label: 'Chưa có hóa đơn', count: sum.missing.orders },
        ]}
        filter={view}
        onFilter={onView}
        action={
          sum.waiting + sum.recorded > 0 && (
            <Tip label="Tải bảng kê (CSV)">
              <Button
                variant="secondary"
                size="icon"
                aria-label="Tải bảng kê (CSV)"
                disabled={busy}
                onClick={download}
              >
                <Download aria-hidden />
              </Button>
            </Tip>
          )
        }
      />
      {view === 'missing' ? (
        <Missing store={store} period={period} />
      ) : (
        <Asked key={view} store={store} period={period} recorded={view === 'recorded'} />
      )}
    </>
  )
}

/** Một bàn bán nhiều lần trong ngày nên tên phải kèm số đơn. */
function OrderName({ of: r }: { of: InvoiceView }) {
  return (
    <span className="flex max-w-60 gap-2">
      <span className="truncate">{r.orderTitle}</span>
      <span className="shrink-0 text-muted-foreground tabular-nums">số {r.orderNumber}</span>
    </span>
  )
}

type ListProps = { store: StoreView; period: Period }

function Asked({ store, period, recorded }: ListProps & { recorded: boolean }) {
  const [opened, setOpened] = useState<string | null>(null)
  const wanted = { ...period, status: recorded ? 'RECORDED' : 'WAITING' } as const
  const { query, rows } = useBatches<InvoiceView[], InvoiceView>(
    getListInvoicesQueryKey(store.id, wanted),
    (slice) => listInvoices(store.id, { ...wanted, ...slice }),
    (page) => page,
  )
  if (query.isPending) return <LoadingPage shape="rows" />
  if (!rows) return <LoadError error={query.error} retry={() => void query.refetch()} />
  const open = rows.find((r) => r.id === opened)
  const name = (r: InvoiceView) => (
    <button type="button" className={ROW_LINK} onClick={() => setOpened(r.id)}>
      {r.buyer.name}
    </button>
  )
  const icon = (r: InvoiceView) => (
    <IconTile icon={r.buyer.kind === 'COMPANY' ? Building2 : UserRound} />
  )
  const columns: Column<InvoiceView>[] = [
    {
      key: 'buyer',
      label: 'Người mua',
      fixed: true,
      cell: (r) => (
        <span className="flex min-w-0 items-center gap-3">
          {icon(r)}
          <span className="min-w-0 max-w-90">
            {name(r)}
            {r.buyer.taxCode && (
              <span className="block text-muted-foreground text-xs tabular-nums">
                {r.buyer.taxCode}
              </span>
            )}
          </span>
        </span>
      ),
    },
    { key: 'order', label: 'Đơn', cell: (r) => <OrderName of={r} /> },
    ...(recorded
      ? [
          {
            key: 'invoice',
            label: 'Số hóa đơn',
            cell: (r: InvoiceView) => (
              <span className="tabular-nums">{r.invoice && numberOf(r.invoice)}</span>
            ),
          },
        ]
      : []),
    { key: 'day', label: 'Ngày bán', cell: (r) => formatDay(r.day) },
    {
      key: 'amount',
      label: 'Số tiền',
      number: true,
      cell: (r) => (
        <span className="inline-flex items-center gap-2">
          {r.changed && <StatusPill tone="attention">Đơn đã đổi</StatusPill>}
          {formatVnd(r.amount ?? 0)}
        </span>
      ),
    },
  ]
  return (
    <>
      {rows.length === 0 ? (
        <EmptyState
          icon={FileCheck}
          title={recorded ? 'Chưa ghi số hóa đơn nào.' : 'Không có đơn nào chờ xuất.'}
          detail={recorded ? undefined : 'Khách cần hóa đơn thì mở đơn của khách, bấm Lấy hóa đơn.'}
        />
      ) : (
        <DataTable
          label={recorded ? 'Đã ghi số' : 'Chờ xuất'}
          columns={columns}
          groups={[{ key: 'all', title: recorded ? 'Đã ghi số' : 'Chờ xuất', rows }]}
          phone={(r) => (
            <div className="flex items-center gap-3">
              {icon(r)}
              <div className="min-w-0 flex-1">
                {name(r)}
                <p className="truncate text-muted-foreground text-xs">
                  {r.invoice
                    ? numberOf(r.invoice)
                    : `${formatDay(r.day)}, số ${r.orderNumber}, ${r.orderTitle}`}
                </p>
              </div>
              <div className="grid shrink-0 justify-items-end gap-0.5">
                <span className="tabular-nums">{formatVnd(r.amount ?? 0)}</span>
                {r.changed && <StatusPill tone="attention">Đơn đã đổi</StatusPill>}
              </div>
            </div>
          )}
        />
      )}
      <OlderRows query={query} loaded={rows.length} />
      {open && <InvoiceDialog store={store} request={open} onClose={() => setOpened(null)} />}
    </>
  )
}

function Missing({ store, period }: ListProps) {
  const tenant = useTenant()
  const { query, rows } = useBatches<MissingInvoice[], MissingInvoice>(
    getListMissingInvoicesQueryKey(store.id, period),
    (slice) => listMissingInvoices(store.id, { ...period, ...slice }),
    (page) => page,
  )
  if (query.isPending) return <LoadingPage shape="rows" />
  if (!rows) return <LoadError error={query.error} retry={() => void query.refetch()} />
  if (rows.length === 0) {
    return <EmptyState icon={FileCheck} title="Đơn nào cũng đã có yêu cầu hóa đơn." />
  }
  const title = (o: MissingInvoice) => (
    <Link
      to="/shops/$tenantId/orders/$orderId"
      params={{ tenantId: tenant.id, orderId: o.id }}
      search={{ store: store.id }}
      className={ROW_LINK}
    >
      {o.orderTitle}
    </Link>
  )
  return (
    <>
      <DataTable
        label="Đơn chưa có hóa đơn"
        columns={[
          {
            key: 'order',
            label: 'Đơn',
            fixed: true,
            cell: (o) => (
              <span className="flex min-w-0 items-center gap-3">
                <IconTile icon={ReceiptText} />
                <span className="min-w-0">{title(o)}</span>
              </span>
            ),
          },
          { key: 'number', label: 'Số đơn', cell: (o) => o.orderNumber },
          { key: 'day', label: 'Ngày bán', cell: (o) => formatDay(o.day) },
          { key: 'total', label: 'Tổng', number: true, cell: (o) => formatVnd(o.total) },
        ]}
        groups={[{ key: 'all', title: 'Đơn chưa có hóa đơn', rows }]}
        phone={(o) => (
          <div className="flex items-center gap-3">
            <IconTile icon={ReceiptText} />
            <div className="min-w-0 flex-1">
              {title(o)}
              <p className="text-muted-foreground text-xs tabular-nums">
                Số {o.orderNumber}, {formatDay(o.day)}
              </p>
            </div>
            <span className="shrink-0 tabular-nums">{formatVnd(o.total)}</span>
          </div>
        )}
      />
      <OlderRows query={query} loaded={rows.length} />
    </>
  )
}
