import { Link, useNavigate } from '@tanstack/react-router'
import {
  Banknote,
  ChevronRight,
  Clock,
  Columns4,
  ListFilter,
  ReceiptText,
  Rows3,
  ScanBarcode,
  ShoppingBag,
} from 'lucide-react'
import { type ReactNode, useState } from 'react'
import {
  type OrderListEntry,
  type StoreView,
  useListOpenOrders,
  useListOrders,
} from '@/api/generated/api'
import { Board } from '@/components/board'
import { useColumns } from '@/components/columns-menu'
import { type Column, DataTable } from '@/components/data-table'
import { DayStepper } from '@/components/day-stepper'
import { EmptyState } from '@/components/empty-state'
import { type Filter, ListToolbar, NothingFound } from '@/components/list-toolbar'
import { Meta } from '@/components/meta'
import { PageHeader } from '@/components/page-header'
import { LoadError, LoadingPage } from '@/components/page-states'
import { Person } from '@/components/person'
import { StatusPill } from '@/components/status-pill'
import { TabsBar } from '@/components/tabs-bar'
import { Button, buttonVariants } from '@/components/ui/button'
import { ViewSwitch } from '@/components/view-switch'
import { handlesCash, LIVE } from '@/features/selling/labels'
import { channelsFor, type SalesChannel } from '@/lib/channels'
import { formatTime, formatVnd, searchKey, shortElapsed } from '@/lib/format'
import { ORDER_KIND } from '@/lib/order-kind'
import { useClock } from '@/lib/use-clock'
import { useStored } from '@/lib/use-stored'
import { useWide } from '@/lib/use-wide'
import { say, sayFor, servesFood } from '@/lib/wording'
import { can } from '@/session/rights'
import { useTenant } from '@/session/tenant'
import { FindByItem } from './find-by-item'
import { HandOver } from './hand-over'
import { KindIcon, OrderLink, orderStatus } from './order-cells'
import { STAGES, STATUS, type Stage, stageOf } from './stages'

type Props = {
  store: StoreView
  /** Có ngày: đang xem đơn của ngày đó. Không có: các đơn đang bán. */
  date: string | undefined
  onDate: (date?: string) => void
  /** Có, kể cả chuỗi rỗng: đang tìm đơn theo món. */
  wanted: string | undefined
  onWanted: (wanted: string) => void
  today: string
}

export function OrdersPage({ store, date, onDate, wanted, onWanted, today }: Props) {
  const tenant = useTenant()
  const navigate = useNavigate()
  const history = handlesCash(tenant.role)
  const atTables = servesFood(tenant.trade)
  const finding = wanted !== undefined
  const wide = useWide()
  return (
    <>
      <PageHeader
        title="Đơn hàng"
        hint="Đang bán gồm mọi đơn chưa đóng, kể cả của ngày trước. Mỗi đơn có một số trong ngày, chạy liên tục; đơn hủy vẫn giữ số."
        action={
          can(tenant, atTables ? 'ORDER' : 'COUNTER') && (
            <Button
              onClick={() =>
                void navigate({
                  to: atTables ? '/shops/$tenantId/takeaway' : '/shops/$tenantId/counter',
                  params: { tenantId: tenant.id },
                  search: { store: store.id },
                })
              }
            >
              {atTables ? <ShoppingBag aria-hidden /> : <ScanBarcode aria-hidden />}
              {atTables ? 'Bán mang đi' : 'Bán ở quầy'}
            </Button>
          )
        }
      />
      {history && (
        <TabsBar
          label="Phần của đơn hàng"
          current={finding ? 'find' : date ? 'day' : 'open'}
          tabs={[
            { key: 'open', label: 'Đang bán' },
            { key: 'day', label: 'Theo ngày' },
            { key: 'find', label: say('Tìm theo món') },
          ]}
          onChange={(key) =>
            key === 'find' ? onWanted('') : onDate(key === 'day' ? today : undefined)
          }
          action={wide && date && <DayStepper date={date} onDate={onDate} />}
        />
      )}
      {finding && history ? (
        <FindByItem store={store} wanted={wanted} onWanted={onWanted} />
      ) : date && history ? (
        <History store={store} date={date} onDate={onDate} />
      ) : (
        <Selling store={store} />
      )}
    </>
  )
}

type Kind = 'ALL' | OrderListEntry['kind'] | SalesChannel
const KINDS = [
  { key: 'ALL', label: 'Mọi loại đơn', icon: ListFilter },
  ...Object.entries(ORDER_KIND).map(([key, kind]) => ({ key, ...kind })),
]
const isOf = (kind: Kind) => (o: OrderListEntry) =>
  kind === 'ALL' || o.kind === kind || o.channel === kind

/** Tìm theo số đơn, tên bàn, tên khách, người bán. */
function useFind(all: OrderListEntry[]) {
  const tables = servesFood(useTenant().trade)
  const [find, setFind] = useState('')
  const [kind, setKind] = useState<Kind>('ALL')
  const key = searchKey(find.replace('#', ''))
  return {
    fits: (o: OrderListEntry) =>
      isOf(kind)(o) &&
      [String(o.number), o.label, o.openedBy].some((t) => searchKey(t).includes(key)),
    search: {
      label: sayFor('Tìm số đơn, bàn, khách', 'Tìm số đơn, khách'),
      value: find,
      onChange: setFind,
    },
    kinds: {
      label: 'Loại đơn',
      value: kind,
      options: [
        ...KINDS.filter((k) => k.key !== 'DINE_IN' || tables || all.some(isOf('DINE_IN'))),
        // Chỉ kênh nào đang có đơn, để danh sách không dài vì sàn quán không bán.
        ...channelsFor(true)
          .filter((c) => c.value !== 'DIRECT' && all.some(isOf(c.value)))
          .map(({ value, label, icon, mark }) => ({ key: value, label, icon, mark })),
      ].map((k) => ({ ...k, count: all.filter(isOf(k.key as Kind)).length })),
      onChange: (k: string) => setKind(k as Kind),
    },
    // Bán lẻ hỏi "đơn từ đâu" trước: kênh nào đang có đơn thì bày thành nút.
    byChannel: {
      filters: tables ? [] : channelFilters(all),
      filter: kind,
      onFilter: setKind,
    },
    clear: () => {
      setFind('')
      setKind('ALL')
    },
  }
}

function channelFilters(all: OrderListEntry[]): Filter<Kind>[] {
  const used = channelsFor(true).filter((c) => all.some((o) => o.channel === c.value))
  if (used.length < 2) return []
  return [
    { key: 'ALL', label: 'Mọi kênh', count: all.length },
    ...used.map(({ value, label, icon, mark, logo }) => ({
      key: value,
      label,
      icon,
      mark,
      logo,
      count: all.filter((o) => o.channel === value).length,
    })),
  ]
}
type Chips<K extends string> = { filters: Filter<K>[]; filter: K; onFilter: (key: K) => void }
type ToolsProps<K extends string> = {
  total: number
  search: ReturnType<typeof useFind>['search']
  kinds: ReturnType<typeof useFind>['kinds']
  byChannel: Chips<Kind>
  /** Tên của bộ lọc theo chặng, theo trạng thái, và mục không lọc của nó. */
  label: string
  every: string
  state: Chips<K>
  action?: ReactNode
}

/** Có đơn từ nhiều kênh thì nút lọc là kênh, còn chặng thu thành một ô chọn: tên nhóm trong danh sách đã nói chặng. */
function Tools<K extends string>(props: ToolsProps<K>) {
  const { kinds, byChannel, label, every, state, ...rest } = props
  if (byChannel.filters.length === 0) {
    return <ListToolbar {...rest} {...state} selects={[kinds]} />
  }
  const options = state.filters.map(({ key, label: name, count }, i) => ({
    key,
    label: i === 0 ? every : name,
    count,
  }))
  return (
    <ListToolbar
      {...rest}
      {...byChannel}
      selects={[
        { label, value: state.filter, options, onChange: (key) => state.onFilter(key as K) },
      ]}
    />
  )
}

function Selling({ store }: { store: StoreView }) {
  useClock()
  const tenant = useTenant()
  const orders = useListOpenOrders(store.id, { query: LIVE })
  const { fits, search, kinds, byChannel, clear } = useFind(orders.data ?? [])
  const [show, setShow] = useState<Stage | 'ALL'>('ALL')
  const [view, setView] = useStored('don-hang', 'list', isView)
  const wide = useWide()
  if (orders.isPending) return <LoadingPage />
  if (orders.isError && !orders.data) {
    return <LoadError error={orders.error} retry={() => void orders.refetch()} />
  }
  const all = orders.data
  if (all.length === 0) {
    return (
      <EmptyState
        icon={ReceiptText}
        title="Không có đơn nào đang bán."
        detail={sayFor(
          'Mở bàn hoặc bán mang đi, đơn sẽ hiện ở đây.',
          'Bán ở quầy, đơn sẽ hiện ở đây.',
        )}
      />
    )
  }
  const groups = STAGES.filter((s) => show === 'ALL' || s.key === show).map((s) => ({
    key: s.key,
    title: s.label,
    icon: s.icon,
    rows: all.filter((o) => stageOf(o) === s.key && fits(o)),
  }))
  const filters: Filter<Stage | 'ALL'>[] = [
    { key: 'ALL', label: 'Tất cả', count: all.length },
    ...STAGES.map((s) => ({ ...s, count: all.filter((o) => stageOf(o) === s.key).length })),
  ]
  const next = (o: OrderListEntry) => (
    <NextStep store={store} order={o} cash={can(tenant, 'SHIFT')} />
  )
  const columns: Column<OrderListEntry>[] = [
    ...identity(store),
    {
      key: 'wait',
      label: 'Đã chờ',
      number: true,
      sort: (o) => -Date.parse(o.openedAt),
      cell: (o) => shortElapsed(o.openedAt),
    },
    { key: 'items', label: say('Món'), number: true, sort: (o) => o.items, cell: (o) => o.items },
    seller,
    {
      key: 'due',
      label: 'Còn thu',
      number: true,
      sort: (o) => o.due,
      cell: (o) => <span className="font-medium">{formatVnd(o.due)}</span>,
    },
    { key: 'next', label: 'Việc tiếp theo', action: true, cell: next },
  ]
  return (
    <>
      <Tools
        total={all.length}
        search={search}
        kinds={kinds}
        byChannel={byChannel}
        label="Chặng"
        every="Mọi chặng"
        state={{ filters, filter: show, onFilter: setShow }}
        {...(wide && {
          action: <ViewSwitch label="Cách xem" views={VIEWS} current={view} onChange={setView} />,
        })}
      />
      {groups.every((g) => g.rows.length === 0) ? (
        <NothingFound
          onClear={() => {
            clear()
            setShow('ALL')
          }}
        />
      ) : wide && view === 'board' ? (
        <Board
          label="Đơn đang bán"
          groups={groups}
          card={(o) => <OrderCard store={store} order={o} next={next(o)} />}
        />
      ) : (
        <DataTable
          filter={`${show}|${kinds.value}|${search.value}`}
          label="Đơn đang bán"
          columns={columns}
          groups={groups}
          phone={(o) => (
            <div className="flex items-center gap-3">
              <KindIcon order={o} />
              <span className="min-w-0 flex-1">
                <OrderLink store={store} order={o} />
                <span className="flex gap-x-3 whitespace-nowrap text-muted-foreground text-xs tabular-nums">
                  <span>#{o.number}</span>
                  <span>{shortElapsed(o.openedAt)}</span>
                  <span className="font-medium text-foreground">{formatVnd(o.due)}</span>
                </span>
              </span>
              {next(o)}
            </div>
          )}
        />
      )}
    </>
  )
}

type View = 'list' | 'board'
const isView = (v: string): v is View => v === 'list' || v === 'board'
const VIEWS = [
  { key: 'list' as const, label: 'Danh sách', icon: Rows3 },
  { key: 'board' as const, label: 'Theo chặng', icon: Columns4 },
]

function OrderCard(props: { store: StoreView; order: OrderListEntry; next: ReactNode }) {
  const { store, order: o } = props
  return (
    <>
      <span className="flex items-center gap-2.5">
        <KindIcon order={o} />
        <span className="min-w-0 flex-1">
          <OrderLink store={store} order={o} />
          <span className="text-muted-foreground text-xs tabular-nums">#{o.number}</span>
        </span>
        <span className="shrink-0 self-start text-xs">
          <Meta icon={Clock} label="Đã chờ">
            {shortElapsed(o.openedAt)}
          </Meta>
        </span>
      </span>
      <span className="flex min-h-10 items-center justify-between gap-2 pt-2.5">
        <span className="font-medium tabular-nums">{formatVnd(o.due)}</span>
        {props.next}
      </span>
    </>
  )
}

/** Mang đi: thu rồi giao ngay tại hàng. Tại bàn thì bấm vào hàng để mở đơn. */
function NextStep(props: { store: StoreView; order: OrderListEntry; cash: boolean }) {
  const { store, order: o, cash } = props
  const tenant = useTenant()
  if (o.awaitingReturn) return <StatusPill tone="attention">Chờ duyệt đổi</StatusPill>
  if (o.pendingCancels > 0) return <StatusPill tone="attention">Chờ duyệt hủy</StatusPill>
  if (o.due > 0 && cash && (o.kind !== 'DINE_IN' || stageOf(o) === 'UNPAID')) {
    return (
      // Dẫn sang trang khác nên phải là liên kết thật, chỉ mang dáng nút.
      <Link
        to="/shops/$tenantId/orders/$orderId"
        params={{ tenantId: tenant.id, orderId: o.id }}
        search={{ store: store.id, pay: 1 }}
        className={buttonVariants({ variant: 'secondary', className: 'relative z-10' })}
      >
        <Banknote aria-hidden />
        Thu tiền<span className="sr-only"> {o.label}</span>
      </Link>
    )
  }
  if (
    o.kind !== 'DINE_IN' &&
    o.due <= 0 &&
    can(tenant, o.kind === 'COUNTER' ? 'COUNTER' : 'ORDER')
  ) {
    return (
      <span className="relative z-10 inline-block">
        <HandOver store={store} order={o} cooking={o.waiting} inRow />
      </span>
    )
  }
  return <ChevronRight aria-hidden className="ml-auto size-5 text-muted-foreground" />
}

type HistoryShow = 'ALL' | 'COMPLETED' | 'OPEN' | 'CUT' | 'CANCELLED'
const IS: Record<HistoryShow, (o: OrderListEntry) => boolean> = {
  ALL: () => true,
  COMPLETED: (o) => o.status === 'COMPLETED',
  OPEN: (o) => o.status === 'OPEN',
  CUT: (o) => o.discount > 0 || o.refunded > 0,
  CANCELLED: (o) => o.status === 'CANCELLED',
}
const HISTORY_FILTERS: { key: HistoryShow; label: string }[] = [
  { key: 'ALL', label: 'Tất cả' },
  { key: 'COMPLETED', label: 'Đã xong' },
  { key: 'OPEN', label: 'Đang bán' },
  { key: 'CUT', label: 'Có giảm, hoàn' },
  { key: 'CANCELLED', label: 'Đã hủy' },
]

function History({
  store,
  date,
  onDate,
}: { store: StoreView; date: string } & Pick<Props, 'onDate'>) {
  const orders = useListOrders(store.id, { date }, { query: { refetchInterval: 30_000 } })
  const { fits, search, kinds, byChannel, clear } = useFind(orders.data ?? [])
  const [show, setShow] = useState<HistoryShow>('ALL')
  const wide = useWide()
  const all = orders.data ?? []
  const shown = all.filter((o) => IS[show](o) && fits(o))
  const filters = HISTORY_FILTERS.map((f) => ({ ...f, count: all.filter(IS[f.key]).length }))
  const { columns, menu } = useColumns<OrderListEntry>('don-hang-ngay', [
    ...identity(store),
    { key: 'at', label: 'Mở lúc', sort: (o) => Date.parse(o.openedAt), cell: opened },
    { key: 'items', label: say('Món'), number: true, sort: (o) => o.items, cell: (o) => o.items },
    seller,
    { key: 'status', label: 'Trạng thái', sort: (o) => STATUS[o.status].label, cell: orderStatus },
    {
      key: 'cut',
      label: 'Giảm, hoàn',
      number: true,
      extra: true,
      sort: (o) => o.discount + o.refunded,
      cell: (o) => (
        <>
          {o.discount > 0 && <span title="Đã giảm">−{formatVnd(o.discount)}</span>}
          {o.refunded > 0 && (
            <span className="pl-2" title="Đã hoàn">
              hoàn {formatVnd(o.refunded)}
            </span>
          )}
        </>
      ),
    },
    {
      key: 'total',
      label: 'Tổng',
      number: true,
      sort: (o) => o.total,
      cell: (o) => <span className="font-medium">{formatVnd(o.total)}</span>,
    },
  ])
  return (
    <>
      <Tools
        total={all.length}
        search={search}
        kinds={kinds}
        byChannel={byChannel}
        label="Trạng thái"
        every="Mọi trạng thái"
        state={{ filters, filter: show, onFilter: setShow }}
        action={wide ? menu : <DayStepper date={date} onDate={onDate} />}
      />
      {orders.isPending && <LoadingPage shape="rows" />}
      {orders.isError && !orders.data && (
        <LoadError error={orders.error} retry={() => void orders.refetch()} />
      )}
      {orders.data?.length === 0 && (
        <EmptyState icon={ReceiptText} title="Không có đơn nào trong ngày này." />
      )}
      {all.length > 0 && shown.length === 0 && (
        <NothingFound
          onClear={() => {
            clear()
            setShow('ALL')
          }}
        />
      )}
      {shown.length > 0 && (
        <DataTable
          filter={`${show}|${kinds.value}|${search.value}`}
          label="Đơn trong ngày"
          columns={columns}
          groups={[{ key: 'all', title: 'Đơn trong ngày', rows: shown }]}
          phone={(o) => (
            <div className="flex items-center gap-3">
              <KindIcon order={o} />
              <span className="min-w-0 flex-1">
                <OrderLink store={store} order={o} />
                <span className="flex gap-x-3 whitespace-nowrap text-muted-foreground text-xs tabular-nums">
                  <span>#{o.number}</span>
                  <span>{opened(o)}</span>
                </span>
              </span>
              <span className="grid shrink-0 justify-items-end gap-1">
                <span className="font-medium tabular-nums">{formatVnd(o.total)}</span>
                {o.status !== 'COMPLETED' && orderStatus(o)}
              </span>
            </div>
          )}
        />
      )}
    </>
  )
}

const opened = (o: OrderListEntry) => formatTime(o.openedAt)
const seller: Column<OrderListEntry> = {
  key: 'by',
  label: 'Người mở',
  extra: true,
  sort: (o) => o.openedBy,
  cell: (o) => <Person name={o.openedBy} />,
}

const identity = (store: StoreView): Column<OrderListEntry>[] => [
  {
    key: 'number',
    fixed: true,
    label: 'Số',
    sort: (o) => o.number,
    cell: (o) => <span className="text-muted-foreground tabular-nums">#{o.number}</span>,
  },
  {
    key: 'label',
    fixed: true,
    label: 'Đơn',
    sort: (o) => o.label,
    cell: (o) => (
      <span className="flex max-w-72 items-center gap-2.5">
        <KindIcon order={o} />
        <OrderLink store={store} order={o} />
      </span>
    ),
  },
]
