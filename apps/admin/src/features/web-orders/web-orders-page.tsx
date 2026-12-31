import { useNavigate } from '@tanstack/react-router'
import {
  Banknote,
  Bike,
  Check,
  Clock,
  Columns4,
  Flame,
  Globe,
  PencilLine,
  Rows3,
  Settings2,
  Truck,
} from 'lucide-react'
import { type ReactNode, useState } from 'react'
import {
  putWebOrderAccepted,
  putWebOrderDelivered,
  putWebOrderStarted,
  type StoreView,
  useGetWebShop,
  useListWebOrders,
  type WebOrderView,
} from '@/api/generated/api'
import { Board } from '@/components/board'
import { ChannelMark } from '@/components/channel-mark'
import { type Column, DataTable, ROW_LINK } from '@/components/data-table'
import { EmptyState } from '@/components/empty-state'
import { type Filter, ListToolbar, NothingFound } from '@/components/list-toolbar'
import { Meta } from '@/components/meta'
import { PageHeader } from '@/components/page-header'
import { LoadError, LoadingPage } from '@/components/page-states'
import { StatusPill } from '@/components/status-pill'
import { Button } from '@/components/ui/button'
import { ViewSwitch } from '@/components/view-switch'
import { handlesCash } from '@/features/selling/labels'
import { channelOf } from '@/lib/channels'
import { formatDate, formatTime, formatVnd, searchKey, shortElapsed } from '@/lib/format'
import { useAction } from '@/lib/use-action'
import { useClock } from '@/lib/use-clock'
import { useStored } from '@/lib/use-stored'
import { useWide } from '@/lib/use-wide'
import { can } from '@/session/rights'
import { useRules } from '@/session/rules'
import { useTenant } from '@/session/tenant'
import { CollectDialog, DispatchDialog, deliveredText, ReturnDialog } from './order-actions'
import { OrderSheet } from './order-sheet'
import { ShopSheet } from './shop-sheet'
import { carriedBy, carrierOf, ENDED, guestOf, STAGES, type Stage, stageOf } from './stage'

type Show = 'LIVE' | Stage
type Open = { what: 'view' | 'dispatch' | 'return'; id: string } | { what: 'collect'; id: string }
type View = 'list' | 'board'
const isView = (v: string): v is View => v === 'list' || v === 'board'
const VIEWS = [
  { key: 'board' as const, label: 'Theo chặng', icon: Columns4 },
  { key: 'list' as const, label: 'Danh sách', icon: Rows3 },
]
const FILTERS: { key: Show; label: string }[] = [
  { key: 'LIVE', label: 'Đang xử lý' },
  { key: 'NEW', label: 'Chờ nhận' },
  { key: 'OUT', label: 'Đang giao' },
  { key: 'OWED', label: 'Chờ nộp tiền' },
  { key: 'ENDED', label: 'Đã kết thúc' },
]
const isIn = (show: Show) => (o: WebOrderView) =>
  show === 'LIVE' ? stageOf(o) !== 'ENDED' : stageOf(o) === show

/** Đơn khách đặt từ trang web, theo việc cửa hàng phải làm tiếp. */
export function WebOrdersPage({
  store,
  setup: linked,
  order: arrived,
  onSheetClosed,
}: {
  store: StoreView
  /** Đang mở phiếu cài trang đặt hàng. */
  setup: boolean
  /** Đơn vừa nhập, mở sẵn phiếu để chép tin cho khách. */
  order?: string | undefined
  onSheetClosed: () => void
}) {
  // Mở bằng nút thì không ghi lên URL, nên tải lại trang là phiếu đóng.
  const [settingUp, setSettingUp] = useState(false)
  const setting = settingUp || linked
  const setSetting = (open: boolean) => {
    setSettingUp(open)
    if (!open && linked) onSheetClosed()
  }
  const tenant = useTenant()
  const rules = useRules(store.id)
  const navigate = useNavigate()
  const manager = can(tenant, 'WEB_SHOP')
  const desk = can(tenant, 'WEB_ORDER')
  const cash = can(tenant, 'SHIFT')
  const delivers = handlesCash(tenant.role) && can(tenant, 'DELIVERED')
  const shop = useGetWebShop(store.id, { query: { enabled: manager } })
  const orders = useListWebOrders(store.id, { query: { refetchInterval: 10_000 } })
  const { run, busy } = useAction()
  const [open, setOpen] = useState<Open | null>(arrived ? { what: 'view', id: arrived } : null)
  const [show, setShow] = useState<Show>('LIVE')
  const [find, setFind] = useState('')
  const [view, setView] = useStored('don-web', 'board', isView)
  const wide = useWide()
  if (orders.isPending) return <LoadingPage shape="list" />
  if (!orders.data) return <LoadError error={orders.error} retry={() => void orders.refetch()} />

  const all = orders.data
  const key = searchKey(find)
  const fits = (o: WebOrderView) =>
    [guestOf(o), o.phone, o.address ?? '', carrierOf(o) ?? '', o.courierCode ?? ''].some((t) =>
      searchKey(t).includes(key),
    )
  const shown = all.filter((o) => isIn(show)(o) && fits(o))
  const held = carriedBy(all)
  const opened = open && all.find((o) => o.id === open.id)
  const holder = open?.what === 'collect' && held.find((h) => h.driverId === open.id)
  const close = () => {
    setOpen(null)
    if (arrived) onSheetClosed()
  }
  const unset = manager && shop.data && !shop.data.code

  const type = desk && (
    <Button
      variant={unset && all.length === 0 ? 'secondary' : 'default'}
      onClick={() =>
        void navigate({
          to: '/shops/$tenantId/chat-order',
          params: { tenantId: tenant.id },
          search: { store: store.id },
        })
      }
    >
      <PencilLine aria-hidden />
      Nhập đơn
    </Button>
  )

  const toOrder = (o: WebOrderView, pay: boolean) =>
    void navigate({
      to: '/shops/$tenantId/orders/$orderId',
      params: { tenantId: tenant.id, orderId: o.id },
      search: { store: store.id, ...(pay && { pay: 1 as const }) },
    })

  /** Một nút cho việc tiếp theo; việc khác nằm trong phiếu của đơn. */
  function next(o: WebOrderView): ReactNode {
    const button = (label: string, icon: typeof Check, onClick: () => void) => {
      const Icon = icon
      return (
        <Button
          variant="secondary"
          className="relative z-10"
          disabled={busy}
          aria-label={`${label}, ${guestOf(o)}`}
          onClick={onClick}
        >
          <Icon aria-hidden />
          {label}
        </Button>
      )
    }
    switch (stageOf(o)) {
      case 'NEW':
        return desk && button('Xem, nhận', Check, () => setOpen({ what: 'view', id: o.id }))
      case 'BOOKED':
        return (
          desk &&
          button(
            'Làm đơn',
            Flame,
            () =>
              void run(
                'Chưa làm được đơn',
                () => putWebOrderStarted(store.id, o.id),
                `Đang làm đơn của ${guestOf(o)}`,
              ),
          )
        )
      case 'READY':
        if (o.delivery) {
          return (
            desk &&
            button(o.state === 'RETURNED' ? 'Giao lại' : 'Giao đi', Bike, () =>
              setOpen({ what: 'dispatch', id: o.id }),
            )
          )
        }
        return cash && button('Thu tiền', Banknote, () => toOrder(o, true))
      case 'OUT':
        return (
          delivers &&
          button(
            'Đã giao',
            Check,
            () =>
              void run(
                'Chưa ghi được',
                () => putWebOrderDelivered(store.id, o.id),
                deliveredText(o),
              ),
          )
        )
      case 'OWED':
        return (
          cash &&
          button('Nhận tiền', Banknote, () => setOpen({ what: 'collect', id: o.driverId ?? '' }))
        )
      default:
        return null
    }
  }

  const name = (o: WebOrderView) => (
    <button
      type="button"
      className={`${ROW_LINK} w-full`}
      title={guestOf(o)}
      onClick={() => setOpen({ what: 'view', id: o.id })}
    >
      {guestOf(o)}
    </button>
  )
  const columns: Column<WebOrderView>[] = [
    {
      key: 'guest',
      label: 'Khách',
      fixed: true,
      sort: guestOf,
      cell: (o) => (
        <span className="flex max-w-64 items-center gap-2.5">
          <Way order={o} />
          <span className="min-w-0">
            {name(o)}
            <Place order={o} />
          </span>
        </span>
      ),
    },
    {
      key: 'phone',
      label: 'Điện thoại',
      extra: true,
      cell: (o) => <span className="tabular-nums">{o.phone}</span>,
    },
    { key: 'when', label: 'Giờ', sort: whenKey, cell: (o) => <When order={o} /> },
    {
      key: 'driver',
      label: 'Người giao',
      sort: (o) => carrierOf(o) ?? '',
      cell: (o) => <span className="block max-w-32 truncate">{carrierOf(o)}</span>,
    },
    {
      key: 'total',
      label: 'Tổng',
      number: true,
      sort: amountOf,
      cell: (o) => <span className="font-medium">{formatVnd(amountOf(o))}</span>,
    },
    {
      key: 'next',
      label: 'Việc tiếp theo',
      action: true,
      cell: (o) => next(o) || <State order={o} />,
    },
  ]
  const stages: { key: Stage; label: string; icon: typeof Clock }[] =
    show === 'ENDED' ? [{ key: 'ENDED', label: 'Đã kết thúc', icon: Check }] : STAGES
  const groups = stages
    .filter((s) => show === 'LIVE' || s.key === show)
    .map((s) => ({
      key: s.key,
      title: s.label,
      icon: s.icon,
      rows: shown.filter((o) => stageOf(o) === s.key),
    }))
  return (
    <>
      <PageHeader
        title="Đơn web"
        hint={`Khách đặt từ trang riêng của cửa hàng, hoặc bạn nhập khi khách chốt qua tin nhắn. Đơn chờ nhận quá ${rules.webOrderWaitsMinutes} phút thì hết hạn. Đơn đã giao vẫn mở tới khi thu ngân nhận tiền tài xế nộp.`}
        action={
          <>
            {manager && shop.data?.code && (
              <Button variant="secondary" onClick={() => setSetting(true)}>
                <Settings2 aria-hidden />
                <span className="max-md:sr-only">Trang đặt hàng</span>
              </Button>
            )}
            {type}
          </>
        }
      />
      {unset && all.length === 0 ? (
        <EmptyState
          icon={Globe}
          title="Chưa có trang đặt hàng."
          detail="Khách mở đường dẫn hoặc quét mã, chọn hàng rồi đến lấy hoặc chờ giao."
          action={
            <Button onClick={() => setSetting(true)}>
              <Settings2 aria-hidden />
              Mở trang đặt hàng
            </Button>
          }
        />
      ) : all.length === 0 ? (
        <EmptyState
          icon={Globe}
          title="Chưa có đơn web nào."
          detail="Đơn mới hiện ở đây, kèm số trên thanh bên."
        />
      ) : (
        <>
          <ListToolbar
            total={all.length}
            search={{ label: 'Tìm tên, số điện thoại, địa chỉ', value: find, onChange: setFind }}
            filters={FILTERS.map(
              (f): Filter<Show> => ({ ...f, count: all.filter(isIn(f.key)).length }),
            )}
            filter={show}
            onFilter={setShow}
            {...(wide && {
              action: (
                <ViewSwitch label="Cách xem" views={VIEWS} current={view} onChange={setView} />
              ),
            })}
          />
          {shown.length === 0 && (
            <NothingFound
              onClear={() => {
                setFind('')
                setShow('LIVE')
              }}
            />
          )}
          {shown.length > 0 && wide && view === 'board' && show === 'LIVE' && (
            <Board
              label="Đơn web đang xử lý"
              // Hẹn giờ ít dùng, trống thì nhường chỗ cho các chặng chính.
              groups={groups.filter((g) => g.key !== 'BOOKED' || g.rows.length > 0)}
              card={(o) => (
                <>
                  <span className="flex items-center gap-2.5">
                    <Way order={o} />
                    <span className="min-w-0 flex-1">
                      {name(o)}
                      <Place order={o} />
                    </span>
                  </span>
                  <span className="flex items-center justify-between gap-2 whitespace-nowrap pt-2.5 text-xs">
                    <When order={o} />
                    <span className="font-medium text-sm tabular-nums">
                      {formatVnd(amountOf(o))}
                    </span>
                  </span>
                  {carrierOf(o) && (
                    <span className="flex pt-1.5 text-xs">
                      <Meta icon={o.courier ? Truck : Bike} label="Người giao">
                        <span className="block truncate">{carrierOf(o)}</span>
                      </Meta>
                    </span>
                  )}
                  {/* Nút chiếm cả bề ngang: cạnh số tiền chục triệu thì cột hẹp không đủ chỗ. */}
                  <span className="grid pt-2.5 empty:hidden">{next(o)}</span>
                </>
              )}
            />
          )}
          {shown.length > 0 && !(wide && view === 'board' && show === 'LIVE') && (
            <DataTable
              label="Đơn web"
              filter={`${show}${find}`}
              columns={columns}
              groups={groups}
              phone={(o) => (
                <div className="flex items-center gap-3">
                  <Way order={o} />
                  <span className="min-w-0 flex-1">
                    {name(o)}
                    <span className="flex flex-wrap gap-x-3 whitespace-nowrap text-muted-foreground text-xs tabular-nums">
                      <When order={o} />
                      <span className="font-medium text-foreground">{formatVnd(amountOf(o))}</span>
                    </span>
                  </span>
                  {next(o) || <State order={o} />}
                </div>
              )}
            />
          )}
        </>
      )}
      {manager && setting && shop.data && (
        <ShopSheet store={store} shop={shop.data} onClose={() => setSetting(false)} />
      )}
      {open?.what === 'view' && opened && (
        <OrderSheet
          store={store}
          order={opened}
          onClose={close}
          onDispatch={() => setOpen({ what: 'dispatch', id: opened.id })}
          onReturn={() => setOpen({ what: 'return', id: opened.id })}
          onOrder={() => toOrder(opened, false)}
          accept={() => putWebOrderAccepted(store.id, opened.id)}
        />
      )}
      {open?.what === 'dispatch' && opened && (
        <DispatchDialog store={store} order={opened} onClose={close} />
      )}
      {open?.what === 'return' && opened && (
        <ReturnDialog store={store} order={opened} onClose={close} />
      )}
      {holder && <CollectDialog store={store} held={holder} onClose={close} />}
    </>
  )
}

/** Đơn đang làm thì theo số còn phải thu, vì có thể đã bớt mặt hàng; còn lại theo số khách đặt. */
const amountOf = (o: WebOrderView) => o.due || o.total
const whenKey = (o: WebOrderView) => Date.parse(o.dueAt ?? o.placedAt)

/** Đơn từ trang web, bài Facebook hay Zalo. */
const Way = ({ order: o }: { order: WebOrderView }) => (
  <>
    <ChannelMark {...channelOf(o.channel)} quiet={o.state === 'DONE'} />
    <span className="sr-only">{channelOf(o.channel).label}</span>
  </>
)

const Place = ({ order: o }: { order: WebOrderView }) => (
  <span
    className="block truncate text-muted-foreground text-xs"
    title={o.address ?? (o.delivery ? '' : 'Đến lấy')}
  >
    {o.delivery ? (o.address ?? 'Đã xóa địa chỉ') : 'Đến lấy'}
  </span>
)

function When({ order: o }: { order: WebOrderView }) {
  useClock()
  if (o.dueAt && !o.endedAt) {
    return (
      <Meta icon={Clock} label="Hẹn">
        {isToday(o.dueAt) ? formatTime(o.dueAt) : shortDateTime(o.dueAt)}
      </Meta>
    )
  }
  if (o.endedAt || o.state === 'EXPIRED') return <span>{formatTime(o.endedAt ?? o.expiresAt)}</span>
  const since = o.deliveredAt ?? o.dispatchedAt ?? o.placedAt
  return <span title="Đã chờ">{shortElapsed(since)}</span>
}
const isToday = (iso: string) => formatDate(iso) === formatDate(new Date().toISOString())
/** Hẹn không quá ít ngày nên bỏ năm, cho vừa cột hẹp. */
const shortDateTime = (iso: string) => `${formatTime(iso)} ${formatDate(iso).slice(0, 5)}`

function State({ order: o }: { order: WebOrderView }) {
  const ended = ENDED[o.state]
  if (!ended) return null
  return (
    <StatusPill tone={o.state === 'DONE' ? 'plain' : 'gone'} icon={ended.icon}>
      {ended.label}
    </StatusPill>
  )
}
