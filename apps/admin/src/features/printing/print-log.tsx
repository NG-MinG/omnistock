import { Link } from '@tanstack/react-router'
import { Printer } from 'lucide-react'
import {
  getListPrintsQueryKey,
  listPrints,
  type PrintLogView,
  type PrintView,
  type StoreView,
} from '@/api/generated/api'
import { type Column, DataTable, type Group, ROW_LINK } from '@/components/data-table'
import { EmptyState } from '@/components/empty-state'
import { IconTile } from '@/components/icon-tile'
import { ListToolbar, NothingFound } from '@/components/list-toolbar'
import { OlderRows } from '@/components/older-rows'
import { LoadError, LoadingPage } from '@/components/page-states'
import { StatusPill } from '@/components/status-pill'
import { formatDate, formatTime } from '@/lib/format'
import { useBatches } from '@/lib/use-batches'
import { servesFood } from '@/lib/wording'
import { useTenant } from '@/session/tenant'
import { KIND_ICONS, KIND_NAMES, kindsFor, type PrintKind } from './labels'

export type LogFilter = { kind?: PrintKind; by?: string; again?: true }
type Props = { store: StoreView; filter: LogFilter; onFilter: (filter: LogFilter) => void }

/** Sổ phiếu đã gửi in. Lọc ở máy chủ, vì sổ dài nhanh hơn mọi danh sách khác. */
export function PrintLog({ store, filter, onFilter }: Props) {
  const tenant = useTenant()
  const { kind, by, again } = filter
  const wanted = { ...(kind && { kind }), ...(by && { by }), ...(again && { again }) }
  const { query, first, rows } = useBatches<PrintLogView, PrintView>(
    getListPrintsQueryKey(store.id, wanted),
    (slice) => listPrints(store.id, { ...wanted, ...slice }),
    (page) => page.prints,
  )
  if (query.isPending) return <LoadingPage shape="rows" />
  if (!rows || !first) {
    return <LoadError error={query.error} retry={() => void query.refetch()} />
  }
  const filtering = !!(kind || by || again)
  if (rows.length === 0 && !filtering) {
    return <EmptyState icon={Printer} title="Chưa in phiếu nào." />
  }
  const change = (next: { [K in keyof LogFilter]?: LogFilter[K] | undefined }) => {
    const { kind: k, by: b, again: a } = { ...filter, ...next }
    onFilter({ ...(k && { kind: k }), ...(b && { by: b }), ...(a && { again: a }) })
  }
  const columns: Column<PrintView>[] = [
    {
      key: 'title',
      label: 'Phiếu',
      fixed: true,
      cell: (p) => (
        <span className="flex min-w-0 items-center gap-3">
          <IconTile icon={KIND_ICONS[p.kind]} />
          <span className="min-w-0">
            <Source print={p} store={store} />
            <span className="block text-muted-foreground text-xs">{kindOf(p)}</span>
          </span>
        </span>
      ),
    },
    { key: 'by', label: 'Người in', cell: (p) => p.printedBy },
    { key: 'number', label: 'Lần in', cell: (p) => <Again print={p} /> },
    { key: 'at', label: 'Giờ', number: true, cell: (p) => formatTime(p.printedAt) },
  ]
  return (
    <>
      <ListToolbar
        total={filtering ? 1 : rows.length}
        selects={[
          {
            label: 'Loại phiếu',
            value: kind ?? '',
            onChange: (key) => change({ kind: (key || undefined) as PrintKind | undefined }),
            options: [
              { key: '', label: 'Mọi loại' },
              ...kindsFor(servesFood(tenant.trade)).map((k) => ({
                key: k,
                label: KIND_NAMES[k],
                icon: KIND_ICONS[k],
              })),
            ],
          },
          {
            label: 'Người in',
            value: by ?? '',
            onChange: (key) => change({ by: key || undefined }),
            options: [
              { key: '', label: 'Mọi người' },
              ...first.people.map((p) => ({ key: p.userId, label: p.name })),
            ],
          },
          {
            label: 'Lần in',
            value: again ? 'AGAIN' : '',
            onChange: (key) => change({ again: key ? true : undefined }),
            options: [
              { key: '', label: 'Mọi lần' },
              { key: 'AGAIN', label: 'In lại' },
            ],
          },
        ]}
      />
      {rows.length === 0 ? (
        <NothingFound onClear={() => onFilter({})} />
      ) : (
        <DataTable
          label="Phiếu đã in"
          columns={columns}
          groups={byDay(rows)}
          filter={JSON.stringify(wanted)}
          named
          phone={(p) => (
            <div className="flex items-center gap-3">
              <IconTile icon={KIND_ICONS[p.kind]} />
              <div className="min-w-0 flex-1">
                <Source print={p} store={store} />
                <p className="truncate text-muted-foreground text-xs">
                  {kindOf(p)}, {p.printedBy}
                </p>
              </div>
              <div className="grid shrink-0 justify-items-end gap-0.5 text-xs">
                <span className="tabular-nums">{formatTime(p.printedAt)}</span>
                {p.number > 1 && <Again print={p} />}
              </div>
            </div>
          )}
        />
      )}
      <OlderRows query={query} loaded={rows.length} />
    </>
  )
}

const kindOf = (p: PrintView) => (p.part ? `${KIND_NAMES[p.kind]}, ${p.part}` : KIND_NAMES[p.kind])

function Again({ print: { number } }: { print: PrintView }) {
  return number > 1 ? (
    <StatusPill tone="attention">Lần {number}</StatusPill>
  ) : (
    <span className="text-muted-foreground">Lần 1</span>
  )
}

/** Mở chứng từ gốc. Ca và khoản thu chi chỉ xem được theo ngày; phiếu kho xem ở sổ kho. */
function Source({ print: p, store }: { print: PrintView; store: StoreView }) {
  const params = { tenantId: useTenant().id }
  const search = { store: store.id }
  const name = p.title || KIND_NAMES[p.kind]
  if (p.orderId) {
    return (
      <Link
        to="/shops/$tenantId/orders/$orderId"
        params={{ ...params, orderId: p.orderId }}
        search={search}
        className={ROW_LINK}
      >
        {name}
      </Link>
    )
  }
  if (p.kind === 'QUOTE') {
    return (
      <Link
        to="/shops/$tenantId/quotes/$quoteId"
        params={{ ...params, quoteId: p.documentId }}
        search={search}
        className={ROW_LINK}
      >
        {name}
      </Link>
    )
  }
  if (p.kind === 'STOCK') {
    return (
      <Link
        to="/shops/$tenantId/stock"
        params={params}
        search={{ ...search, view: p.title === 'Chuyển kho' ? 'transfers' : 'documents' }}
        className={ROW_LINK}
      >
        {name}
      </Link>
    )
  }
  return (
    <Link
      to="/shops/$tenantId/today"
      params={params}
      search={{ ...search, ...(p.day && { date: p.day }) }}
      className={ROW_LINK}
    >
      {name}
    </Link>
  )
}

function byDay(rows: PrintView[]): Group<PrintView>[] {
  const days = new Map<string, PrintView[]>()
  for (const p of rows) {
    const day = formatDate(p.printedAt)
    days.set(day, [...(days.get(day) ?? []), p])
  }
  return [...days].map(([day, list]) => ({ key: day, title: day, rows: list }))
}
