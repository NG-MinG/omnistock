import {
  Armchair,
  Ban,
  CalendarClock,
  CalendarPlus,
  Check,
  Clock,
  DoorOpen,
  Globe,
  HandCoins,
  type LucideIcon,
  Phone,
  Users,
  UserX,
} from 'lucide-react'
import { useState } from 'react'
import {
  type BookingView,
  type EndBookingRequestReason,
  putBookingEnded,
  type StoreView,
  useListBookings,
  useListBookingsWithDeposit,
  useListRequestedBookings,
} from '@/api/generated/api'
import { ActionDialog } from '@/components/action-dialog'
import { ChoiceGrid } from '@/components/choice-grid'
import { type Column, DataTable, ROW_LINK } from '@/components/data-table'
import { DayStepper } from '@/components/day-stepper'
import { EmptyState } from '@/components/empty-state'
import { ListToolbar, NothingFound } from '@/components/list-toolbar'
import { Meta } from '@/components/meta'
import { MoreMenu } from '@/components/more-menu'
import { PageHeader } from '@/components/page-header'
import { LoadError, LoadingPage } from '@/components/page-states'
import { StatusPill, type Tone } from '@/components/status-pill'
import { Button } from '@/components/ui/button'
import { TakeDeposit } from '@/features/cash/deposit-dialogs'
import { clockOf } from '@/lib/booking-time'
import { businessDay, formatDate, formatDay, searchKey } from '@/lib/format'
import { useAction } from '@/lib/use-action'
import { useClock } from '@/lib/use-clock'
import { can } from '@/session/rights'
import { useRules } from '@/session/rules'
import { useTenant } from '@/session/tenant'
import { BookingSheet } from './booking-sheet'
import { SeatDialog } from './seat-dialog'

type Status = BookingView['status']
type Show = 'ALL' | 'REQUESTED' | 'BOOKED' | 'SEATED' | 'GONE'
type Props = { store: StoreView; date: string; onDate: (date: string) => void }
type Open =
  | { what: 'edit' | 'seat' | 'cancel' | 'refuse' | 'deposit'; booking: BookingView }
  | { what: 'new' }

const DONE: Record<
  Exclude<Status, 'BOOKED' | 'REQUESTED'>,
  { label: string; tone: Tone; icon: LucideIcon }
> = {
  SEATED: { label: 'Đã tới', tone: 'busy', icon: Armchair },
  CANCELLED: { label: 'Đã hủy', tone: 'gone', icon: Ban },
  NO_SHOW: { label: 'Không tới', tone: 'gone', icon: UserX },
}
const isAsked = (b: BookingView) => b.status === 'REQUESTED'
const FILTERS: { key: Show; label: string; test: (b: BookingView) => boolean }[] = [
  { key: 'ALL', label: 'Tất cả', test: () => true },
  { key: 'REQUESTED', label: 'Chờ trả lời', test: isAsked },
  { key: 'BOOKED', label: 'Chờ khách', test: (b) => b.status === 'BOOKED' },
  { key: 'SEATED', label: 'Đã tới', test: (b) => b.status === 'SEATED' },
  {
    key: 'GONE',
    label: 'Hủy, không tới',
    test: (b) => b.status === 'CANCELLED' || b.status === 'NO_SHOW',
  },
]
const isLate = (b: BookingView) => b.status === 'BOOKED' && Date.parse(b.startsAt) < Date.now()

/** Lịch khách đặt bàn của một ngày, theo giờ tới. */
export function BookingsPage({ store, date, onDate }: Props) {
  useClock()
  const tenant = useTenant()
  const rules = useRules(store.id)
  const writes = can(tenant, 'BOOKING')
  const bookings = useListBookings(
    store.id,
    { date },
    { query: { refetchInterval: 30_000, placeholderData: (before) => before } },
  )
  const requests = useListRequestedBookings(store.id, { query: { refetchInterval: 30_000 } })
  const paid = useListBookingsWithDeposit(store.id, { query: { refetchInterval: 30_000 } })
  const { run, busy } = useAction()
  const [open, setOpen] = useState<Open | null>(null)
  const [show, setShow] = useState<Show>('ALL')
  const [find, setFind] = useState('')
  const close = () => setOpen(null)
  if (bookings.isPending) return <LoadingPage shape="list" />
  if (!bookings.data) {
    return <LoadError error={bookings.error} retry={() => void bookings.refetch()} />
  }
  const all = [...(requests.data ?? []), ...bookings.data]
  const key = searchKey(find.trim())
  const rows = all
    .filter(FILTERS.find((f) => f.key === show)?.test ?? (() => true))
    .filter((b) =>
      [b.guestName, b.phone ?? '', b.tableName ?? '', b.note ?? ''].some((t) =>
        searchKey(t).includes(key),
      ),
    )
  const today = date === businessDay()

  const name = (b: BookingView) =>
    writes && (b.status === 'BOOKED' || isAsked(b)) ? (
      <button
        type="button"
        className={ROW_LINK}
        title={b.guestName}
        onClick={() => setOpen({ what: 'edit', booking: b })}
      >
        {b.guestName}
      </button>
    ) : (
      <span className="block truncate font-medium" title={b.guestName}>
        {b.guestName}
      </span>
    )
  const state = (b: BookingView) => {
    if (b.status === 'REQUESTED') return null
    if (b.status !== 'BOOKED') {
      const { label, tone, icon } = DONE[b.status]
      return (
        <StatusPill tone={tone} icon={icon}>
          {label}
        </StatusPill>
      )
    }
    if (isLate(b)) {
      return (
        <StatusPill tone="attention" icon={Clock}>
          Trễ giờ
        </StatusPill>
      )
    }
    return (
      paid.data?.includes(b.id) && (
        <StatusPill tone="plain" icon={HandCoins}>
          Đã cọc
        </StatusPill>
      )
    )
  }
  const answer = (b: BookingView) =>
    writes && (
      <span className="relative flex shrink-0 items-center justify-end gap-1.5">
        <Button
          variant="secondary"
          aria-label={`Trả lời ${b.guestName}`}
          onClick={() => setOpen({ what: 'edit', booking: b })}
        >
          <Check aria-hidden />
          Trả lời
        </Button>
        <MoreMenu
          label={`Việc khác của ${b.guestName}`}
          items={[
            {
              label: 'Không nhận được',
              icon: Ban,
              onClick: () => setOpen({ what: 'refuse', booking: b }),
            },
          ]}
        />
      </span>
    )
  const act = (b: BookingView) =>
    isAsked(b)
      ? answer(b)
      : b.status === 'BOOKED' && (
          <span className="relative flex shrink-0 items-center justify-end gap-1.5">
            {today && can(tenant, 'SEAT') && (
              <Button
                variant="secondary"
                aria-label={`Nhận khách ${b.guestName}`}
                onClick={() => setOpen({ what: 'seat', booking: b })}
              >
                <DoorOpen aria-hidden />
                <span className="max-sm:hidden">Nhận khách</span>
              </Button>
            )}
            {writes && (
              <MoreMenu
                label={`Việc khác của ${b.guestName}`}
                items={[
                  ...(can(tenant, 'DEPOSIT')
                    ? [
                        {
                          label: 'Nhận cọc',
                          icon: HandCoins,
                          onClick: () => setOpen({ what: 'deposit' as const, booking: b }),
                        },
                      ]
                    : []),
                  {
                    label: 'Hủy đặt bàn',
                    icon: Ban,
                    onClick: () => setOpen({ what: 'cancel', booking: b }),
                  },
                  ...(isLate(b)
                    ? [
                        {
                          label: 'Khách không tới',
                          icon: UserX,
                          disabled: busy,
                          onClick: () =>
                            void run(
                              'Chưa ghi được',
                              () => putBookingEnded(store.id, b.id, {}),
                              `Đã ghi ${b.guestName} không tới`,
                            ),
                        },
                      ]
                    : []),
                ]}
              />
            )}
          </span>
        )
  const columns: Column<BookingView>[] = [
    {
      key: 'time',
      label: 'Giờ',
      sort: (b) => b.startsAt,
      cell: (b) => <Time booking={b} />,
    },
    {
      key: 'guest',
      label: 'Khách',
      sort: (b) => b.guestName,
      cell: (b) => (
        <span className="block max-w-52">
          {name(b)}
          {b.note && (
            <span className="block truncate text-muted-foreground text-xs" title={b.note}>
              {b.note}
            </span>
          )}
        </span>
      ),
    },
    {
      key: 'guests',
      label: 'Số khách',
      number: true,
      sort: (b) => b.guests,
      cell: (b) => b.guests,
    },
    {
      key: 'table',
      label: 'Bàn',
      sort: (b) => b.tableName ?? '',
      cell: (b) => (
        <span className="block max-w-32 truncate" title={b.tableName ?? ''}>
          {b.tableName ?? <span className="text-muted-foreground">Chọn sau</span>}
        </span>
      ),
    },
    {
      key: 'phone',
      label: 'Điện thoại',
      extra: true,
      cell: (b) => <span className="tabular-nums">{b.phone}</span>,
    },
    { key: 'status', label: 'Trạng thái', cell: state },
    { key: 'act', label: 'Việc', action: true, cell: act },
  ]
  const add = (
    <Button onClick={() => setOpen({ what: 'new' })}>
      <CalendarPlus aria-hidden className="max-md:hidden" />
      Đặt bàn
    </Button>
  )
  return (
    <>
      <PageHeader
        title="Đặt bàn"
        hint={`Bàn có khách đặt hiện giờ hẹn trên sơ đồ bàn trước ${rules.bookingShownHours} giờ. Số điện thoại chỉ còn 3 số cuối khi khách đã tới hoặc đã hủy.`}
        action={<DayStepper date={date} ahead={180} onDate={onDate} />}
      />
      {all.length === 0 ? (
        <EmptyState
          icon={CalendarClock}
          title="Ngày này chưa có khách đặt."
          {...(writes && { action: add })}
        />
      ) : (
        <ListToolbar
          total={all.length}
          search={{ label: 'Tìm tên, số điện thoại, bàn', value: find, onChange: setFind }}
          filters={FILTERS.map((f) => ({ ...f, count: all.filter(f.test).length }))}
          filter={show}
          onFilter={setShow}
          {...(writes && { action: add })}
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
          label="Khách đặt bàn"
          filter={`${date}${show}${find}`}
          columns={columns}
          groups={[
            { key: 'asked', title: 'Chờ trả lời', icon: Globe, rows: rows.filter(isAsked) },
            {
              key: 'day',
              title: formatDay(date),
              icon: CalendarClock,
              rows: rows.filter((b) => !isAsked(b)),
            },
          ].filter((g) => g.rows.length > 0)}
          named={rows.some(isAsked)}
          phone={(b) => (
            <div className="flex items-center gap-3">
              <span className="w-12 shrink-0">
                <Time booking={b} />
              </span>
              <span className="min-w-0 flex-1">
                {name(b)}
                <span className="flex min-w-0 items-center gap-x-3 text-muted-foreground text-xs">
                  <span className="shrink-0">
                    <Meta icon={Users} label="Số khách">
                      {b.guests}
                    </Meta>
                  </span>
                  <Meta icon={Armchair} label="Bàn">
                    <span className="block truncate" title={b.tableName ?? ''}>
                      {b.tableName ?? 'Chọn sau'}
                    </span>
                  </Meta>
                </span>
              </span>
              {state(b)}
              {act(b)}
            </div>
          )}
        />
      )}
      {open?.what === 'new' && <BookingSheet store={store} date={date} onClose={close} />}
      {open?.what === 'edit' && (
        <BookingSheet store={store} date={date} booking={open.booking} onClose={close} />
      )}
      {open?.what === 'seat' && <SeatDialog store={store} booking={open.booking} onClose={close} />}
      {open?.what === 'refuse' && (
        <RefuseDialog store={store} booking={open.booking} onClose={close} />
      )}
      {open?.what === 'deposit' && (
        <TakeDeposit store={store} booking={open.booking} onClose={close} />
      )}
      {open?.what === 'cancel' && (
        <CancelDialog store={store} booking={open.booking} onClose={close} />
      )}
    </>
  )
}

const REASONS: { value: EndBookingRequestReason & string; label: string; icon: LucideIcon }[] = [
  { value: 'GUEST_CANCELLED', label: 'Khách hủy', icon: Phone },
  { value: 'SHOP_CANNOT', label: 'Quán không nhận được', icon: Ban },
  { value: 'MISTAKE', label: 'Ghi nhầm', icon: UserX },
]

/** Yêu cầu khách tự gửi có thể thuộc ngày khác ngày đang xem, nên ghi cả ngày. */
function Time({ booking: b }: { booking: BookingView }) {
  return (
    <>
      <span className="display block text-sm tabular-nums">{clockOf(b.startsAt)}</span>
      {isAsked(b) && (
        <span className="block text-muted-foreground text-xs tabular-nums">
          {formatDate(b.startsAt).slice(0, 5)}
        </span>
      )}
    </>
  )
}

type DialogProps = { store: StoreView; booking: BookingView; onClose: () => void }

function RefuseDialog({ store, booking: b, onClose }: DialogProps) {
  return (
    <ActionDialog
      title={`Không nhận được ${b.guestName}, ${clockOf(b.startsAt)}`}
      description="Khách thấy ngay trên trang của họ. Không đổi lại được."
      submitLabel="Báo không nhận"
      onClose={onClose}
      onSubmit={async () => {
        await putBookingEnded(store.id, b.id, { reason: 'SHOP_CANNOT' })
        return undefined
      }}
    />
  )
}

function CancelDialog(props: DialogProps) {
  const { store, booking: b, onClose } = props
  const [reason, setReason] = useState<(typeof REASONS)[number]['value'] | ''>('')
  return (
    <ActionDialog
      title={`Hủy đặt bàn của ${b.guestName}, ${clockOf(b.startsAt)}`}
      description="Không khôi phục được. Muốn giữ lại thì đặt mới."
      submitLabel="Hủy đặt bàn"
      onClose={onClose}
      onSubmit={async () => {
        if (!reason) return 'Chọn lý do'
        await putBookingEnded(store.id, b.id, { reason })
        return undefined
      }}
    >
      <ChoiceGrid legend="Lý do" options={REASONS} value={reason} onChange={setReason} />
    </ActionDialog>
  )
}
