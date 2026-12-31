import { Link } from '@tanstack/react-router'
import {
  BookOpen,
  CalendarClock,
  CalendarPlus,
  ChevronRight,
  CircleCheckBig,
  Clock,
  Globe,
  Hourglass,
  LayoutGrid,
  LockOpen,
  PackageMinus,
  PackagePlus,
  ReceiptText,
  Scale,
  TriangleAlert,
  Wallet,
} from 'lucide-react'
import { useState } from 'react'
import {
  type DayView,
  putShiftCount,
  type ShiftView,
  type StoreView,
  useGetDay,
  useGetInvoiceSummary,
  useGetRevenueYear,
  useGetSalesReport,
  useListChannelAccounts,
  useListRiskAlerts,
  useListStock,
  useListSuppliers,
  useListWebOrders,
} from '@/api/generated/api'
import { ActionDialog } from '@/components/action-dialog'
import { DayStepper } from '@/components/day-stepper'
import { EmptyState } from '@/components/empty-state'
import { Change, Figure, Figures } from '@/components/figures'
import { HourChart } from '@/components/hour-chart'
import { LabeledField } from '@/components/labeled-field'
import { Meta } from '@/components/meta'
import { MoneyInput } from '@/components/money-input'
import { NOTICE_LINK, Notice } from '@/components/notice'
import { PageHeader } from '@/components/page-header'
import { LoadError, LoadingPage } from '@/components/page-states'
import { Section } from '@/components/section'
import { Button, buttonVariants } from '@/components/ui/button'
import { Breakdown } from '@/features/reports/breakdown'
import { ChannelMix } from '@/features/reports/channel-mix'
import { TopItems } from '@/features/reports/top-items'
import { SetupList, useSetup } from '@/features/settings/setup-list'
import { changeFrom, hourNow } from '@/lib/compare'
import {
  businessDay,
  dayCloses,
  formatHour,
  formatTime,
  formatVnd,
  shiftDay,
  weekday,
} from '@/lib/format'
import { usePendingApprovals } from '@/lib/pending-approvals'
import { markNotice } from '@/lib/revenue-mark'
import { say, sayFor, servesFood } from '@/lib/wording'
import { can } from '@/session/rights'
import { useMyPages } from '@/session/rules'
import { useTenant } from '@/session/tenant'
import { PrintShift } from './print-shift'
import { Movements } from './shift-page'
import { ShiftResult } from './shift-result'

type Props = { store: StoreView; date: string; onDate: (date: string) => void }

export function DayPage({ store, date, onDate }: Props) {
  const day = useGetDay(store.id, date, { query: { refetchInterval: 30_000 } })
  return (
    <>
      <PageHeader
        title="Trong ngày"
        hint={`Ngày kinh doanh chốt lúc ${formatHour(dayCloses())}: đơn trước giờ đó vẫn tính cho ngày hôm trước.`}
        action={<DayStepper date={date} onDate={onDate} />}
      />
      {day.isPending && <LoadingPage shape="rows" />}
      {day.isError && !day.data && <LoadError error={day.error} retry={() => void day.refetch()} />}
      {day.data && <Day store={store} day={day.data} remind={date === businessDay()} />}
    </>
  )
}

function YearReminder() {
  const { id, role } = useTenant()
  // Số cả năm đổi chậm mà truy vấn nặng, nên giữ một giờ.
  const { data } = useGetRevenueYear(Number(businessDay().slice(0, 4)), {
    query: { enabled: role === 'OWNER', staleTime: 3_600_000 },
  })
  const reminder = data && markNotice(data)
  return (
    reminder && (
      <Notice
        action={
          <Link
            to="/shops/$tenantId/reports/year"
            params={{ tenantId: id }}
            className={NOTICE_LINK}
          >
            Xem cả năm
          </Link>
        }
      >
        {reminder}
      </Notice>
    )
  )
}

function Day({ store, day, remind }: { store: StoreView; day: DayView; remind: boolean }) {
  const tenant = useTenant()
  const { sales } = day
  const today = day.date === businessDay()
  // Quán ăn đông vắng theo thứ, nên mốc so là đúng thứ đó tuần trước.
  const lastWeek = useGetDay(store.id, shiftDay(day.date, -7)).data?.sales.hours ?? []
  const change = changeFrom(lastWeek, sales.hours, today ? hourNow() : undefined)
  const allAlerts = useListRiskAlerts(store.id, {
    query: { enabled: can(tenant, 'ALERTS') },
  }).data
  // Cảnh báo không gắn với một ngày; chỉ nhắc ở ngày hôm nay.
  const alerts = today ? (allAlerts?.filter((a) => !a.conclusion).length ?? 0) : 0
  const suppliers = useListSuppliers(store.id, {
    query: { enabled: today && can(tenant, 'PURCHASE') },
  }).data
  const dues = today ? (suppliers?.filter((s) => s.due?.overdue || s.due?.soon).length ?? 0) : 0
  // Bán lẻ, đa kênh: đơn từ xa, hàng cạn và tiền sàn giữ là việc hằng ngày.
  const retail = today && !servesFood(tenant.trade)
  const pages = new Set<string>(useMyPages(store.id).map((p) => p.to))
  const sells = retail && pages.has('/shops/$tenantId/channels')
  const holders = useListChannelAccounts(store.id, {
    query: { enabled: sells && can(tenant, 'PAYOUT') },
  }).data
  const held = retail ? (holders?.reduce((sum, a) => sum + a.owed, 0) ?? 0) : 0
  const stock = useListStock(store.id, {
    query: { enabled: retail && pages.has('/shops/$tenantId/stock') },
  }).data
  const web = useListWebOrders(store.id, {
    query: { enabled: retail && pages.has('/shops/$tenantId/web-orders') },
  }).data
  const off = day.shifts.filter((s) => s.result && s.result.difference !== 0)
  const open = day.shifts.filter((s) => !s.result)
  const reads = can(tenant, 'REPORTS')
  const report = useGetSalesReport(
    store.id,
    { from: day.date, to: day.date },
    { query: { enabled: reads } },
  ).data
  // Ẩn mục Hóa đơn thì số này vẫn hiện (docs/specs/EIN-1, quy tắc 7).
  const missing = useGetInvoiceSummary(
    store.id,
    { from: day.date, to: day.date },
    { query: { enabled: can(tenant, 'INVOICE') } },
  ).data?.missing.orders
  const nothingYet = sales.completedOrders + sales.openOrders + day.shifts.length === 0
  // Kho dữ liệu dùng chung với khung, nên có thể có sẵn cả khi màn này không hỏi.
  const waiting = <T,>(list: T[] | undefined, is: (one: T) => boolean) =>
    retail ? (list?.filter(is).length ?? 0) : 0
  const todo = [
    {
      icon: Globe,
      count: waiting(web, (o) => o.state === 'WAITING'),
      text: 'đơn web mới',
      to: '/shops/$tenantId/web-orders',
    },
    {
      icon: PackageMinus,
      count: waiting(stock, (i) => i.active && i.state !== 'OK'),
      text: 'hàng sắp hết',
      to: '/shops/$tenantId/stock',
    },
    {
      icon: Hourglass,
      count: waiting(holders, (a) => a.late),
      text: 'bên trả chậm',
      to: '/shops/$tenantId/channels',
    },
    {
      icon: CircleCheckBig,
      count: usePendingApprovals(store.id),
      text: 'chờ duyệt',
      // Máy tính: hai số này đã đứng cạnh tên trang.
      phone: retail,
      to: '/shops/$tenantId/approvals',
    },
    {
      icon: TriangleAlert,
      count: alerts,
      text: 'cảnh báo',
      to: '/shops/$tenantId/alerts',
      phone: retail,
    },
    { icon: Scale, count: off.length, text: 'ca lệch tiền', hash: 'shifts' },
    // Đang giờ bán thì ca nào cũng đang mở; ở cửa hàng bán lẻ, danh sách ca ngay bên dưới đã nói.
    { icon: LockOpen, count: retail ? 0 : open.length, text: 'ca chưa đóng', hash: 'shifts' },
    {
      icon: ReceiptText,
      count: sales.openOrders,
      text: 'đơn chưa xong',
      to: '/shops/$tenantId/orders',
    },
    {
      icon: CalendarClock,
      count: dues,
      text: 'nơi tới hạn trả',
      to: '/shops/$tenantId/purchasing',
    },
  ].filter((t) => t.count > 0)
  const params = { tenantId: tenant.id }
  const search = { store: store.id }

  const setup = useSetup()
  const setupList = today && setup.reached && (
    <SetupList storeId={store.id} reached={setup.reached} onHide={setup.hide} />
  )

  const tasks = todo.length > 0 && (
    <section aria-label="Cần xem" className="bleed pad rise border-b py-2.5">
      <h2 className="sr-only">Cần xem</h2>
      <ul className="grid grid-cols-2 gap-2 xl:flex xl:flex-wrap">
        {todo.map(({ icon: Icon, count, text, to, hash, phone }) => (
          <li key={text} className={phone ? 'md:hidden' : undefined}>
            <Link
              to={to ?? '.'}
              params={params}
              search={to ? search : true}
              {...(hash && { hash })}
              className="flex items-center gap-2 rounded-full bg-accent px-3.5 py-1.5 font-normal text-accent-foreground outline-none transition-colors hover:bg-tint pointer-coarse:min-h-11 focus-visible:ring-3 focus-visible:ring-ring"
            >
              <Icon aria-hidden className="size-5 shrink-0 text-muted-foreground" />
              <span className="min-w-0 flex-1 truncate">
                <span className="pr-0.5 font-medium tabular-nums">{count}</span> {text}
              </span>
              <ChevronRight aria-hidden className="size-4 shrink-0 max-md:hidden" />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  )

  if (nothingYet) {
    return (
      <>
        {remind && <YearReminder />}
        {setupList}
        {tasks}
        <EmptyState
          icon={CalendarPlus}
          title="Chưa có đơn nào trong ngày này."
          {...(!setupList && { detail: say('Quán mới thì làm lần lượt ba bước.') })}
        />
        {!setupList && (
          <ol className="mx-auto grid w-full max-w-3xl gap-2.5 pb-8 md:grid-cols-3">
            {(
              [
                [say('Nhập thực đơn'), BookOpen, '/shops/$tenantId/menu', {}],
                ...(servesFood(tenant.trade)
                  ? [
                      [
                        'Thêm bàn',
                        LayoutGrid,
                        '/shops/$tenantId/tables',
                        { ...search, view: 'arrange' },
                      ] as const,
                    ]
                  : [['Nhập tồn kho', PackagePlus, '/shops/$tenantId/stock', search] as const]),
                ['Thêm ngăn tiền, mở ca', Wallet, '/shops/$tenantId/shifts', search],
              ] as const
            ).map(([text, Icon, to, where], i) => (
              <li key={to}>
                <Link
                  to={to}
                  params={params}
                  search={where}
                  className="group flex h-full items-center gap-3 rounded-lg border p-4 font-medium outline-none transition-colors hover:border-primary/50 hover:bg-accent focus-visible:ring-3 focus-visible:ring-ring"
                >
                  <Icon aria-hidden className="size-5 shrink-0 text-muted-foreground" />
                  <span className="min-w-0 flex-1">
                    {i + 1}. {text}
                  </span>
                  <ChevronRight aria-hidden className="size-4 text-muted-foreground" />
                </Link>
              </li>
            ))}
          </ol>
        )}
      </>
    )
  }
  return (
    <>
      {setupList}
      {todo.length === 0 ? <Notice tone="good">Tiền mặt khớp, không còn việc chờ.</Notice> : tasks}
      <Figures>
        <Figure
          label="Bán được"
          change={
            change !== null && (
              <Change percent={change}>
                so với {today && 'cùng giờ '}
                {weekday(day.date)} tuần trước
              </Change>
            )
          }
          note={
            <>
              {sales.completedOrders} đơn
              {!!missing && (
                <>
                  ,{' '}
                  <Link
                    to="/shops/$tenantId/invoices"
                    params={params}
                    search={{ ...search, view: 'missing', from: day.date, to: day.date }}
                    className="underline underline-offset-4"
                  >
                    {missing} chưa có hóa đơn
                  </Link>
                </>
              )}
            </>
          }
          {...(sales.serviceFees + sales.surcharges + sales.timeCharges > 0 && {
            hint: (
              <Breakdown
                rows={[
                  ['Phí dịch vụ', sales.serviceFees],
                  ['Phụ thu, phí giao', sales.surcharges],
                  ['Tiền giờ', sales.timeCharges],
                ]}
              />
            ),
          })}
          main
        >
          {formatVnd(sales.sales)}
        </Figure>
        <Figure label="Giảm giá">{formatVnd(sales.discounted)}</Figure>
        <Figure label="Hoàn tiền">{formatVnd(sales.refunded)}</Figure>
        <Figure
          label={say('Hủy món')}
          {...(sales.wastedAmount + sales.refusedCancels > 0 && {
            note: (
              <span className="flex flex-wrap gap-x-3 gap-y-1">
                {sales.wastedAmount > 0 && (
                  <span>
                    {sayFor('đã nấu', 'đã giao')} {formatVnd(sales.wastedAmount)}
                  </span>
                )}
                {sales.refusedCancels > 0 && (
                  <span className="font-normal text-warn-ink">
                    không được duyệt {formatVnd(sales.refusedCancels)}
                  </span>
                )}
              </span>
            ),
          })}
        >
          {formatVnd(sales.cancelledAmount)}
        </Figure>
      </Figures>
      {report && (
        <ChannelMix
          channels={report.channels}
          action={
            held > 0 && (
              <Link
                to="/shops/$tenantId/channels"
                params={params}
                search={search}
                className={buttonVariants({ variant: 'ghost', className: '-my-1 -mr-2.5' })}
              >
                <span>
                  Đang giữ <span className="font-medium tabular-nums">{formatVnd(held)}</span>
                </span>
                <ChevronRight aria-hidden />
              </Link>
            )
          }
        />
      )}
      {remind && <YearReminder />}
      <div
        className={
          reads ? 'split hug lg:grid lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]' : undefined
        }
      >
        <div>
          <HourChart hours={sales.hours} before={lastWeek} inset />
          <Section id="shifts" title="Các ca">
            {day.shifts.length === 0 && (
              <p className="py-3 text-muted-foreground">Chưa mở ca nào.</p>
            )}
            <ul className="rise-list divide-y">
              {day.shifts.map((s) => (
                <Shift key={s.id} store={store} shift={s} />
              ))}
            </ul>
          </Section>
        </div>
        {reads && (
          <section
            aria-label={say('Món bán chạy')}
            className="pt-4 pb-3 max-lg:border-t lg:border-l"
          >
            <div className="flex min-h-8 items-center justify-between gap-3">
              <h2 className="display text-sm">{say('Món bán chạy')}</h2>
              <Link
                to="/shops/$tenantId/reports"
                params={params}
                search={{ ...search, view: 'items', from: day.date, to: day.date }}
                className={buttonVariants({ variant: 'ghost', className: '-my-1 -mr-2.5' })}
              >
                {say('Báo cáo món')}
                <ChevronRight aria-hidden />
              </Link>
            </div>
            {report ? (
              <TopItems store={store} items={report.items} />
            ) : (
              <LoadingPage shape="rows" />
            )}
          </section>
        )}
      </div>
    </>
  )
}

/** Quản lý đóng thay được khi người giữ ca về mất; vẫn phải đếm trước. */
function Shift({ store, shift }: { store: StoreView; shift: ShiftView }) {
  const [counting, setCounting] = useState(false)
  const [counted, setCounted] = useState<number | null>(null)
  return (
    <li className="py-4 first:pt-1">
      <div className="flex items-center justify-between gap-3 pb-2">
        <h3 className="min-w-0 truncate font-medium text-sm">
          {shift.drawerName}, {shift.cashier}
        </h3>
        <span className="shrink-0 whitespace-nowrap">
          <Meta icon={Clock} label="Từ">
            {formatTime(shift.openedAt)}
            {shift.closedAt && ` – ${formatTime(shift.closedAt)}`}
          </Meta>
        </span>
      </div>
      <ShiftResult shift={shift}>
        {shift.movements.length > 0 && <Movements store={store} shift={shift} />}
      </ShiftResult>
      <PrintShift store={store} shift={shift} />
      {!shift.closedAt && (
        <Button variant="secondary" className="mt-2" onClick={() => setCounting(true)}>
          Đếm, đóng ca<span className="sr-only"> của {shift.cashier}</span>
        </Button>
      )}
      {counting && (
        <ActionDialog
          title={`Đóng ca của ${shift.cashier}`}
          description="Chỉ làm khi người giữ ca không tự đóng được. Tên bạn được ghi vào nhật ký."
          submitLabel={counted === null ? 'Đóng ca' : `Đã đếm ${formatVnd(counted)}, đóng ca`}
          onClose={() => setCounting(false)}
          onSubmit={async () => {
            if (counted === null) return 'Nhập số tiền đếm được, không có thì ghi 0'
            await putShiftCount(store.id, shift.id, { countedCash: counted })
            return undefined
          }}
        >
          <LabeledField label="Tiền đếm được">
            {(c) => (
              <MoneyInput
                placeholder="Đếm xong rồi nhập"
                {...c}
                value={counted}
                onChange={setCounted}
              />
            )}
          </LabeledField>
        </ActionDialog>
      )}
    </li>
  )
}
