import { Link } from '@tanstack/react-router'
import {
  Ban,
  CalendarClock,
  CalendarPlus,
  CircleUser,
  Clock,
  HandCoins,
  type LucideIcon,
  Phone,
  ReceiptText,
  UserCheck,
  Users,
  UserX,
} from 'lucide-react'
import { useState } from 'react'
import {
  type AppointmentView,
  type EndAppointmentRequestReason,
  putAppointmentArrived,
  putAppointmentEnded,
  type StoreView,
  useListAppointments,
  useListWorkers,
} from '@/api/generated/api'
import { ActionDialog } from '@/components/action-dialog'
import { ChoiceGrid } from '@/components/choice-grid'
import { type Column, DataTable, ROW_LINK } from '@/components/data-table'
import { DayStepper } from '@/components/day-stepper'
import { EmptyState } from '@/components/empty-state'
import { ListToolbar, NothingFound } from '@/components/list-toolbar'
import { MoreMenu } from '@/components/more-menu'
import { PageHeader } from '@/components/page-header'
import { LoadError, LoadingPage } from '@/components/page-states'
import { StatusPill, type Tone } from '@/components/status-pill'
import { Button, buttonVariants } from '@/components/ui/button'
import { clockOf } from '@/lib/booking-time'
import { businessDay, searchKey } from '@/lib/format'
import { useAction } from '@/lib/use-action'
import { useClock } from '@/lib/use-clock'
import { can } from '@/session/rights'
import { useTenant } from '@/session/tenant'
import { AppointmentSheet } from './appointment-sheet'
import { isOff } from './days-off'
import { WorkersSheet } from './workers-sheet'

type Status = AppointmentView['status']
type Show = 'ALL' | 'BOOKED' | 'ARRIVED' | 'UNBILLED' | 'GONE'
type Props = { store: StoreView; date: string; onDate: (date: string) => void }
type Open =
  { what: 'edit' | 'cancel'; appointment: AppointmentView } | { what: 'new' } | { what: 'workers' }

const DONE: Record<Exclude<Status, 'BOOKED'>, { label: string; tone: Tone; icon: LucideIcon }> = {
  ARRIVED: { label: 'Đã tới', tone: 'busy', icon: UserCheck },
  CANCELLED: { label: 'Đã hủy', tone: 'gone', icon: Ban },
  NO_SHOW: { label: 'Không tới', tone: 'gone', icon: UserX },
}
const FILTERS: { key: Show; label: string; test: (a: AppointmentView) => boolean }[] = [
  { key: 'ALL', label: 'Tất cả', test: () => true },
  { key: 'BOOKED', label: 'Chờ khách', test: (a) => a.status === 'BOOKED' },
  { key: 'ARRIVED', label: 'Đã tới', test: (a) => a.status === 'ARRIVED' },
  { key: 'UNBILLED', label: 'Chưa tính tiền', test: (a) => a.status === 'ARRIVED' && !a.order },
  {
    key: 'GONE',
    label: 'Hủy, không tới',
    test: (a) => a.status === 'CANCELLED' || a.status === 'NO_SHOW',
  },
]
const isLate = (a: AppointmentView) => a.status === 'BOOKED' && Date.parse(a.startsAt) < Date.now()
const endOf = (a: AppointmentView) =>
  clockOf(new Date(Date.parse(a.startsAt) + a.minutes * 60_000).toISOString())
const servicesOf = (a: AppointmentView) => a.services.map((s) => s.name).join(', ')

/** Lịch hẹn của một ngày, gom theo người làm. */
export function AppointmentsPage({ store, date, onDate }: Props) {
  useClock()
  const tenant = useTenant()
  const manages = can(tenant, 'WORKER_PAY')
  const appointments = useListAppointments(
    store.id,
    { date },
    { query: { refetchInterval: 30_000, placeholderData: (before) => before } },
  )
  const workers = useListWorkers(store.id)
  const { run, busy } = useAction()
  const [open, setOpen] = useState<Open | null>(null)
  const [show, setShow] = useState<Show>('ALL')
  const [find, setFind] = useState('')
  const close = () => setOpen(null)
  if (appointments.isPending || workers.isPending) return <LoadingPage shape="list" />
  if (!appointments.data || !workers.data) {
    const failed = appointments.data ? workers : appointments
    return <LoadError error={failed.error} retry={() => void failed.refetch()} />
  }
  const all = appointments.data
  const key = searchKey(find.trim())
  const rows = all
    .filter(FILTERS.find((f) => f.key === show)?.test ?? (() => true))
    .filter((a) =>
      [a.guestName, a.phone ?? '', a.workerName ?? '', servicesOf(a), a.note ?? ''].some((t) =>
        searchKey(t).includes(key),
      ),
    )
  const today = date === businessDay()
  const filtering = show !== 'ALL' || key !== ''
  const groups = [
    ...workers.data.map((w) => ({
      key: w.id,
      title: w.name,
      icon: CircleUser,
      rows: rows.filter((a) => a.workerId === w.id),
      // Người còn trống cũng hiện, để biết xếp khách cho ai.
      ...(w.active && !filtering && { empty: isOff(w, date) ? 'Nghỉ' : 'Chưa có khách' }),
    })),
    {
      key: 'later',
      title: 'Chưa chọn người',
      icon: Users,
      rows: rows.filter((a) => !a.workerId),
    },
  ]

  const name = (a: AppointmentView) =>
    a.status === 'BOOKED' ? (
      <button
        type="button"
        className={ROW_LINK}
        title={a.guestName}
        onClick={() => setOpen({ what: 'edit', appointment: a })}
      >
        {a.guestName}
      </button>
    ) : (
      <span className="block truncate font-medium" title={a.guestName}>
        {a.guestName}
      </span>
    )
  const state = (a: AppointmentView) => {
    if (a.order) {
      return (
        <StatusPill tone="plain" icon={HandCoins}>
          Đã tính tiền
        </StatusPill>
      )
    }
    if (a.status !== 'BOOKED') {
      const { label, tone, icon } = DONE[a.status]
      return (
        <StatusPill tone={tone} icon={icon}>
          {label}
        </StatusPill>
      )
    }
    return (
      isLate(a) && (
        <StatusPill tone="attention" icon={Clock}>
          Trễ giờ
        </StatusPill>
      )
    )
  }
  const act = (a: AppointmentView) => {
    if (a.order) {
      return (
        <span className="relative flex shrink-0 justify-end">
          <Link
            to="/shops/$tenantId/orders/$orderId"
            params={{ tenantId: tenant.id, orderId: a.order.id }}
            search={{ store: store.id }}
            aria-label={`Xem đơn ${a.order.label} của ${a.guestName}`}
            className={buttonVariants({ variant: 'ghost' })}
          >
            <ReceiptText aria-hidden />
            <span className="max-sm:hidden">Xem đơn</span>
          </Link>
        </span>
      )
    }
    // Khách hôm trước chưa tính tiền thì vẫn phải tính được.
    if (a.status === 'ARRIVED') {
      if (!can(tenant, 'COUNTER')) return null
      return (
        <span className="relative flex shrink-0 justify-end">
          <Link
            to="/shops/$tenantId/counter"
            params={{ tenantId: tenant.id }}
            search={{
              store: store.id,
              appointment: a.id,
              ...(a.services.length > 0 && { add: a.services.map((s) => s.itemId).join(',') }),
              ...(a.workerId && { worker: a.workerId }),
            }}
            aria-label={`Tính tiền ${a.guestName}`}
            className={buttonVariants({ variant: 'secondary' })}
          >
            <HandCoins aria-hidden />
            <span className="max-sm:hidden">Tính tiền</span>
          </Link>
        </span>
      )
    }
    if (a.status !== 'BOOKED') return null
    return (
      <span className="relative flex shrink-0 items-center justify-end gap-1.5">
        {today && (
          <Button
            variant="secondary"
            aria-label={`Khách tới ${a.guestName}`}
            disabled={busy}
            onClick={() => void run('Chưa ghi được', () => putAppointmentArrived(store.id, a.id))}
          >
            <UserCheck aria-hidden />
            <span className="max-sm:hidden">Khách tới</span>
          </Button>
        )}
        <MoreMenu
          label={`Việc khác của ${a.guestName}`}
          items={[
            {
              label: 'Hủy lịch',
              icon: Ban,
              onClick: () => setOpen({ what: 'cancel', appointment: a }),
            },
            ...(isLate(a)
              ? [
                  {
                    label: 'Khách không tới',
                    icon: UserX,
                    disabled: busy,
                    onClick: () =>
                      void run('Chưa ghi được', () => putAppointmentEnded(store.id, a.id, {})),
                  },
                ]
              : []),
          ]}
        />
      </span>
    )
  }
  const services = (a: AppointmentView) => servicesOf(a) || 'Chưa chọn dịch vụ'
  const columns: Column<AppointmentView>[] = [
    { key: 'time', label: 'Giờ', sort: (a) => a.startsAt, cell: (a) => <Time of={a} /> },
    {
      key: 'guest',
      label: 'Khách',
      sort: (a) => a.guestName,
      cell: (a) => (
        <span className="block max-w-52">
          {name(a)}
          {a.note && (
            <span className="block truncate text-muted-foreground text-xs" title={a.note}>
              {a.note}
            </span>
          )}
        </span>
      ),
    },
    {
      key: 'services',
      label: 'Dịch vụ',
      cell: (a) => (
        <span
          className={`line-clamp-2 max-w-64 whitespace-normal ${a.services.length > 0 ? '' : 'text-muted-foreground'}`}
          title={services(a)}
        >
          {services(a)}
        </span>
      ),
    },
    {
      key: 'phone',
      label: 'Điện thoại',
      extra: true,
      cell: (a) => <span className="tabular-nums">{a.phone}</span>,
    },
    { key: 'status', label: 'Trạng thái', cell: state },
    { key: 'act', label: 'Việc', action: true, cell: act },
  ]
  const add = (
    <Button onClick={() => setOpen({ what: 'new' })}>
      <CalendarPlus aria-hidden />
      {/* Điện thoại có thêm nút "…": nhường chỗ cho ô tìm. */}
      <span className={manages && all.length > 0 ? 'max-md:sr-only' : ''}>Ghi lịch</span>
    </Button>
  )
  const editWorkers = () => setOpen({ what: 'workers' })
  const more = manages && (
    <>
      <Button variant="secondary" className="max-md:hidden" onClick={editWorkers}>
        <Users aria-hidden />
        Người làm
      </Button>
      <span className="md:hidden">
        <MoreMenu
          label="Việc khác"
          items={[{ label: 'Người làm', icon: Users, onClick: editWorkers }]}
        />
      </span>
    </>
  )
  const actions = (
    <span className="flex shrink-0 gap-2">
      {more}
      {add}
    </span>
  )
  return (
    <>
      <PageHeader
        title="Lịch hẹn"
        hint="Một người làm không nhận hai khách chồng giờ. Số điện thoại chỉ còn 3 số cuối khi khách đã tới hoặc đã hủy."
        action={<DayStepper date={date} ahead={180} onDate={onDate} />}
      />
      {all.length === 0 ? (
        <EmptyState icon={CalendarClock} title="Ngày này chưa có lịch hẹn." action={actions} />
      ) : (
        <ListToolbar
          total={all.length}
          search={{ label: 'Tìm khách, dịch vụ, người làm', value: find, onChange: setFind }}
          filters={FILTERS.map((f) => ({ ...f, count: all.filter(f.test).length }))}
          filter={show}
          onFilter={setShow}
          action={actions}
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
          label="Lịch hẹn"
          filter={`${date}${show}${find}`}
          columns={columns}
          groups={groups}
          named
          phone={(a) => (
            <div className="flex items-center gap-3">
              <span className="w-16 shrink-0">
                <Time of={a} />
              </span>
              <span className="min-w-0 flex-1">
                {name(a)}
                <span className="block truncate text-muted-foreground text-xs">{services(a)}</span>
              </span>
              {state(a)}
              {act(a)}
            </div>
          )}
        />
      )}
      {open?.what === 'new' && <AppointmentSheet store={store} date={date} onClose={close} />}
      {open?.what === 'edit' && (
        <AppointmentSheet
          store={store}
          date={date}
          appointment={open.appointment}
          onClose={close}
        />
      )}
      {open?.what === 'cancel' && (
        <CancelDialog store={store} appointment={open.appointment} onClose={close} />
      )}
      {open?.what === 'workers' && (
        <WorkersSheet store={store} workers={workers.data} onClose={close} />
      )}
    </>
  )
}

function Time({ of: a }: { of: AppointmentView }) {
  return (
    <>
      <span className="display block text-sm tabular-nums">{clockOf(a.startsAt)}</span>
      <span className="block whitespace-nowrap text-muted-foreground text-xs tabular-nums">
        đến {endOf(a)}
      </span>
    </>
  )
}

const REASONS: {
  value: EndAppointmentRequestReason & string
  label: string
  icon: LucideIcon
}[] = [
  { value: 'GUEST_CANCELLED', label: 'Khách hủy', icon: Phone },
  { value: 'SHOP_CANNOT', label: 'Cửa hàng không nhận được', icon: Ban },
  { value: 'MISTAKE', label: 'Ghi nhầm', icon: UserX },
]

function CancelDialog(props: {
  store: StoreView
  appointment: AppointmentView
  onClose: () => void
}) {
  const { store, appointment: a, onClose } = props
  const [reason, setReason] = useState<(typeof REASONS)[number]['value'] | ''>('')
  return (
    <ActionDialog
      title={`Hủy lịch của ${a.guestName}, ${clockOf(a.startsAt)}`}
      description="Không khôi phục được. Muốn giữ lại thì ghi lịch mới."
      submitLabel="Hủy lịch"
      onClose={onClose}
      onSubmit={async () => {
        if (!reason) return 'Chọn lý do'
        await putAppointmentEnded(store.id, a.id, { reason })
        return undefined
      }}
    >
      <ChoiceGrid legend="Lý do" options={REASONS} value={reason} onChange={setReason} />
    </ActionDialog>
  )
}
