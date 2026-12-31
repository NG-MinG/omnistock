import { keepPreviousData } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import { CalendarRange, SearchX, Undo2 } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { type Found, type StoreView, useSearchOrders } from '@/api/generated/api'
import { type Column, DataTable } from '@/components/data-table'
import { EmptyState } from '@/components/empty-state'
import { ItemName } from '@/components/item-name'
import { ListToolbar } from '@/components/list-toolbar'
import { Notice } from '@/components/notice'
import { LoadError, LoadingPage } from '@/components/page-states'
import { Button, buttonVariants } from '@/components/ui/button'
import { businessDay, formatDateTime, formatVnd, shiftDay } from '@/lib/format'
import { useScanner } from '@/lib/use-scanner'
import { say, sayFor } from '@/lib/wording'
import { useTenant } from '@/session/tenant'
import { useListPlace } from './list-place'
import { KindIcon, OrderLink, orderStatus } from './order-cells'

const SPANS = ['30', '90'] as const
type Span = (typeof SPANS)[number]
const SHORTEST = 2
const PAUSE = 300

type Row = Found & { id: string }
type Props = { store: StoreView; wanted: string; onWanted: (wanted: string) => void }

/** Khách mất bill: quét hoặc gõ món đã mua, ra các đơn có món đó. */
export function FindByItem({ store, wanted, onWanted }: Props) {
  const [text, setText] = useState(wanted)
  const [span, setSpan] = useState<Span>('30')
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  useEffect(() => () => clearTimeout(timer.current), [])
  const today = businessDay()
  const q = wanted.trim()
  const found = useSearchOrders(
    store.id,
    { q, from: shiftDay(today, -Number(span)), to: today },
    { query: { enabled: q.length >= SHORTEST, placeholderData: keepPreviousData } },
  )
  function type(value: string) {
    setText(value)
    clearTimeout(timer.current)
    timer.current = setTimeout(() => onWanted(value), PAUSE)
  }
  useScanner((code) => {
    clearTimeout(timer.current)
    setText(code)
    onWanted(code)
  })

  const rows = (found.data?.orders ?? []).map((f) => ({ ...f, id: f.order.id }))
  const columns: Column<Row>[] = [
    {
      key: 'label',
      fixed: true,
      label: 'Đơn',
      sort: (r) => Date.parse(r.order.openedAt),
      cell: (r) => (
        <span className="flex max-w-56 items-center md:max-xl:max-w-40 gap-2.5">
          <KindIcon order={r.order} />
          <span className="min-w-0">
            <OrderLink store={store} order={r.order} />
            <span className="block text-muted-foreground text-xs tabular-nums">{soldAt(r)}</span>
          </span>
        </span>
      ),
    },
    { key: 'matched', label: say('Món khớp'), cell: (r) => <Matched found={r} /> },
    { key: 'status', label: 'Trạng thái', extra: true, cell: (r) => orderStatus(r.order) },
    {
      key: 'total',
      label: 'Tổng',
      number: true,
      sort: (r) => r.order.total,
      cell: (r) => <span className="font-medium">{formatVnd(r.order.total)}</span>,
    },
    {
      key: 'return',
      label: 'Đổi, trả',
      action: true,
      cell: (r) => <Return store={store} found={r} />,
    },
  ]
  return (
    <>
      <ListToolbar
        total={1}
        search={{
          label: sayFor('Tên món, mã vạch', 'Tên hàng, mã vạch, serial'),
          value: text,
          onChange: type,
        }}
        selects={[
          {
            label: 'Khoảng ngày',
            value: span,
            options: SPANS.map((key) => ({ key, label: `${key} ngày qua`, icon: CalendarRange })),
            onChange: (key) => setSpan(SPANS.find((s) => s === key) ?? '30'),
          },
        ]}
      />
      {found.data?.more && q.length >= SHORTEST && (
        <Notice>Chỉ hiện {rows.length} đơn mới nhất. Gõ rõ tên hơn hoặc chọn ít ngày hơn.</Notice>
      )}
      {q.length < SHORTEST ? (
        <EmptyState
          icon={SearchX}
          title="Khách mất bill?"
          detail={say('Quét món khách mang tới, hoặc gõ tên. Không cần dấu.')}
        />
      ) : found.isPending ? (
        <LoadingPage shape="rows" />
      ) : found.isError && !found.data ? (
        <LoadError error={found.error} retry={() => void found.refetch()} />
      ) : rows.length === 0 ? (
        <EmptyState
          icon={SearchX}
          title={say(`Không có đơn nào bán món này trong ${span} ngày qua.`)}
          action={
            span !== '90' && (
              <Button variant="secondary" onClick={() => setSpan('90')}>
                Tìm trong 90 ngày
              </Button>
            )
          }
        />
      ) : (
        <DataTable
          label={say('Đơn có món này')}
          columns={columns}
          groups={[{ key: 'all', title: say('Đơn có món này'), rows }]}
          phone={(r) => (
            <div className="grid gap-1.5">
              <span className="flex items-baseline justify-between gap-3">
                <OrderLink store={store} order={r.order} />
                <span className="shrink-0 font-medium tabular-nums">
                  {formatVnd(r.order.total)}
                </span>
              </span>
              <span className="flex items-end justify-between gap-3">
                <span className="grid min-w-0 gap-0.5">
                  <Matched found={r} />
                  <span className="text-muted-foreground text-xs tabular-nums">{soldAt(r)}</span>
                </span>
                {r.order.status === 'COMPLETED' ? (
                  <Return store={store} found={r} />
                ) : (
                  orderStatus(r.order)
                )}
              </span>
            </div>
          )}
        />
      )}
    </>
  )
}

const soldAt = (r: Row) => formatDateTime(r.order.openedAt)

const Matched = ({ found }: { found: Row }) => (
  <span className="grid min-w-0 gap-0.5 whitespace-normal md:min-w-32">
    {found.matched.slice(0, 2).map((m) => (
      <span key={m.name} className="flex min-w-0 max-w-120 gap-1.5">
        <span className="shrink-0 font-medium tabular-nums">{m.quantity}×</span>
        <span className="min-w-0">
          <ItemName name={m.name} />
          {m.serial && (
            <span className="block break-all text-muted-foreground text-xs tabular-nums">
              Serial {m.serial}
            </span>
          )}
        </span>
      </span>
    ))}
    {found.matched.length > 2 && (
      <span className="text-muted-foreground text-xs">
        và {found.matched.length - 2}
        {say(' món khác')}
      </span>
    )}
  </span>
)

function Return({ store, found }: { store: StoreView; found: Row }) {
  const tenant = useTenant()
  const place = useListPlace()
  if (found.order.status !== 'COMPLETED') return null
  return (
    <Link
      to="/shops/$tenantId/orders/$orderId"
      params={{ tenantId: tenant.id, orderId: found.order.id }}
      search={{ store: store.id, ...place, view: 'return' }}
      title="Đổi, trả"
      className={buttonVariants({ variant: 'secondary', className: 'relative z-10 shrink-0' })}
    >
      <Undo2 aria-hidden />
      {/* Máy tính bảng chỉ đủ chỗ cho biểu tượng. */}
      <span className="md:max-xl:sr-only">Đổi, trả</span>
      <span className="sr-only"> {found.order.label}</span>
    </Link>
  )
}
