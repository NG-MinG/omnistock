import { useNavigate } from '@tanstack/react-router'
import {
  Armchair,
  CalendarClock,
  ChefHat,
  CircleCheck,
  CircleX,
  Clock,
  Combine,
  HandPlatter,
  type LucideIcon,
  Plus,
  Printer,
  ReceiptText,
  Timer,
  TimerOff,
  Users,
} from 'lucide-react'
import { useState } from 'react'
import {
  type Buffet,
  type FloorTable,
  putBookingSeated,
  putSession,
  type StoreView,
  useGetFloor,
} from '@/api/generated/api'
import { ActionDialog } from '@/components/action-dialog'
import { ChoiceGrid } from '@/components/choice-grid'
import { EmptyState } from '@/components/empty-state'
import { Figure, Figures } from '@/components/figures'
import { ListToolbar, NothingFound } from '@/components/list-toolbar'
import { PageHeader } from '@/components/page-header'
import { LoadError, LoadingPage } from '@/components/page-states'
import { Section } from '@/components/section'
import { CountPill, StatusPill } from '@/components/status-pill'
import { Button } from '@/components/ui/button'
import { clockOf } from '@/lib/booking-time'
import { elapsed, formatDigits, formatTime, formatVnd, searchKey, shortElapsed } from '@/lib/format'
import { useAction } from '@/lib/use-action'
import { useClock } from '@/lib/use-clock'
import { say } from '@/lib/wording'
import { can } from '@/session/rights'
import { useTenant } from '@/session/tenant'
import { minutesLeft, phaseOf } from './buffet'
import { GuestRequestList } from './guest-requests'
import { byArea, LIVE } from './labels'

type Props = { store: StoreView; onArrange: () => void }

export function FloorPage({ store, onArrange }: Props) {
  useClock()
  const tenant = useTenant()
  const navigate = useNavigate()
  const floor = useGetFloor(store.id, { query: LIVE })
  const { run, busy } = useAction()
  const [only, setOnly] = useState<Show>('all')
  const [find, setFind] = useState('')
  const [asking, setAsking] = useState<FloorTable | null>(null)
  if (floor.isPending) return <LoadingPage shape="tiles" />
  if (floor.isError && !floor.data) {
    return <LoadError error={floor.error} retry={() => void floor.refetch()} />
  }
  const tables = floor.data

  const test = FILTERS.find((f) => f.key === only)?.test ?? (() => true)
  const key = searchKey(find)
  const matches = (t: FloorTable) =>
    test(t) && (searchKey(t.name).includes(key) || searchKey(t.area).includes(key))

  const goTo = (table: FloorTable, sessionId: string) =>
    navigate({
      to: '/shops/$tenantId/tables/$sessionId',
      params: { tenantId: tenant.id, sessionId },
      search: { store: store.id, ...(!table.sessionId && { view: 'add-items' as const }) },
    })
  const enter = (table: FloorTable) =>
    run(`Chưa mở được ${table.name}`, async () =>
      goTo(table, table.sessionId ?? (await openTable(store.id, table.id))),
    )

  return (
    <>
      <PageHeader
        title="Bàn"
        action={
          can(tenant, 'TABLE_SETUP') && (
            <Button variant="secondary" onClick={onArrange}>
              <Armchair aria-hidden />
              Sắp xếp bàn
            </Button>
          )
        }
      />
      <GuestRequestList store={store} />
      {tables.length > 0 && <Now tables={tables} />}
      {tables.length === 0 && (
        <EmptyState
          icon={Armchair}
          title="Chưa có bàn nào."
          {...(can(tenant, 'TABLE_SETUP')
            ? { action: <Button onClick={onArrange}>Thêm bàn</Button> }
            : { detail: 'Nhờ quản lý thêm bàn.' })}
        />
      )}
      <ListToolbar
        total={tables.length}
        search={{ label: 'Tìm bàn', value: find, onChange: setFind }}
        filters={FILTERS.filter(
          (f) => f.key !== 'ending' || only === 'ending' || tables.some((t) => t.buffet),
        ).map((f) => ({ ...f, count: tables.filter(f.test).length }))}
        filter={only}
        onFilter={setOnly}
      />
      {tables.length > 0 && !tables.some(matches) && (
        <NothingFound
          onClear={() => {
            setFind('')
            setOnly('all')
          }}
        />
      )}
      {byArea(tables.filter(matches)).map(([area, list]) => (
        <Section key={area} title={area} count={list.length}>
          <ul className="rise-list grid grid-cols-2 gap-2.5 sm:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-6">
            {list.map((table) => (
              <li key={table.id}>
                <button
                  type="button"
                  disabled={busy || (!table.sessionId && !can(tenant, 'TABLE'))}
                  onClick={() =>
                    !table.sessionId && table.booking && can(tenant, 'SEAT')
                      ? setAsking(table)
                      : void enter(table)
                  }
                  className={`flex h-30 w-full flex-col rounded-tile p-3.5 text-left outline-none transition-[scale,box-shadow,background-color] duration-300 ease-spring active:duration-75 hover:lift-2 focus-visible:ring-3 focus-visible:ring-ring active:scale-[0.97] ${tone(table)}`}
                >
                  <span className="flex w-full items-center justify-between gap-2">
                    <span title={table.name} className="display min-w-0 truncate text-sm">
                      {table.name}
                    </span>
                    {table.buffet?.endsAt ? (
                      <TimeLeft buffet={table.buffet} />
                    ) : (
                      table.openedAt && (
                        <span className="inline-flex shrink-0 items-center gap-1 text-muted-foreground text-xs tabular-nums">
                          <Clock aria-hidden className="size-3.5" />
                          <span aria-hidden>{shortElapsed(table.openedAt)}</span>
                          <span className="sr-only">{elapsed(table.openedAt) ?? 'vừa vào'}</span>
                        </span>
                      )
                    )}
                  </span>
                  {table.sessionId ? (
                    <Seated table={table} />
                  ) : (
                    <span className="mt-auto flex w-full items-center justify-between text-muted-foreground">
                      <span className="sr-only">Trống</span>
                      <span className="min-w-0 truncate text-xs tabular-nums">
                        {table.booking ? (
                          <Coming booking={table.booking} />
                        ) : (
                          <Price table={table} />
                        )}
                      </span>
                      {can(tenant, 'TABLE') && <Plus aria-hidden className="size-5" />}
                    </span>
                  )}
                </button>
              </li>
            ))}
          </ul>
        </Section>
      ))}
      {asking?.booking && (
        <WhoDialog
          table={asking}
          booking={asking.booking}
          onClose={() => setAsking(null)}
          onOther={async () => goTo(asking, await openTable(store.id, asking.id))}
          onBooked={async (id) => {
            const { sessionId } = await putBookingSeated(store.id, id, { tableId: asking.id })
            if (sessionId) await goTo(asking, sessionId)
          }}
        />
      )}
    </>
  )
}

/** Khoản khách trả thêm khi ngồi bàn này. */
const Price = ({ table: t }: { table: FloorTable }) =>
  t.hourlyRate > 0 ? (
    <>
      <span className="sr-only">, giá </span>
      {formatVnd(t.hourlyRate)}/giờ
    </>
  ) : (
    t.surcharge > 0 && (
      <>
        <span className="sr-only">, phụ thu </span>+{formatVnd(t.surcharge)}
      </>
    )
  )

/** Bàn buffet: còn bao lâu quan trọng hơn đã ngồi bao lâu. */
function TimeLeft({ buffet }: { buffet: Buffet }) {
  const phase = phaseOf(buffet)
  if (phase === 'OVER') return <StatusPill tone="attention">Hết giờ</StatusPill>
  const left = `còn ${minutesLeft(buffet)}′`
  return phase === 'SOON' ? (
    <StatusPill tone="attention">
      <span className="sr-only">Sắp hết giờ, </span>
      {left}
    </StatusPill>
  ) : (
    <span className="shrink-0 text-muted-foreground text-xs tabular-nums">{left}</span>
  )
}

type Booking = NonNullable<FloorTable['booking']>

const Coming = ({ booking: b }: { booking: Booking }) => (
  <span className="flex items-center gap-1 font-medium text-foreground">
    <CalendarClock aria-hidden className="size-4 shrink-0 text-muted-foreground" />
    <span className="sr-only">Khách đặt </span>
    <span className="shrink-0">{clockOf(b.startsAt)}</span>
    <span className="min-w-0 truncate font-normal">{b.guestName}</span>
  </span>
)

/** Bàn đang giữ cho khách đặt: hỏi ai vừa ngồi, để lần đặt không bị bỏ quên. */
function WhoDialog(props: {
  table: FloorTable
  booking: Booking
  onClose: () => void
  onOther: () => Promise<void>
  onBooked: (bookingId: string) => Promise<void>
}) {
  const { table, booking: b, onClose } = props
  const [who, setWho] = useState<'BOOKED' | 'OTHER' | ''>('')
  return (
    <ActionDialog
      title={`${table.name} giữ cho ${b.guestName}, ${clockOf(b.startsAt)}`}
      submitLabel={`Mở ${table.name}`}
      onClose={onClose}
      onSubmit={async () => {
        if (!who) return 'Chọn khách vừa ngồi'
        await (who === 'BOOKED' ? props.onBooked(b.id) : props.onOther())
        return undefined
      }}
    >
      <ChoiceGrid
        legend="Khách vừa ngồi"
        options={[
          { value: 'BOOKED', label: `Khách đặt, ${b.guests} người`, icon: CalendarClock },
          { value: 'OTHER', label: 'Khách khác', icon: Users },
        ]}
        value={who}
        onChange={setWho}
      />
    </ActionDialog>
  )
}

/** Tình hình cả sàn. Màn hẹp bỏ dải này: bộ lọc ngay dưới đã có số bàn. */
function Now({ tables }: { tables: FloorTable[] }) {
  const sum = (of: (t: FloorTable) => number) => tables.reduce((all, t) => all + of(t), 0)
  const seated = tables.filter((t) => t.sessionId).length
  const guests = sum((t) => t.guests ?? 0)
  return (
    <div className="max-lg:hidden">
      <Figures>
        <Figure main label="Tạm tính chưa thu">
          {formatVnd(sum((t) => Math.max(0, t.due)))}
        </Figure>
        <Figure label="Bàn có khách" {...(guests > 0 && { note: `${formatDigits(guests)} khách` })}>
          {seated}
          <span className="font-normal text-muted-foreground">/{tables.length}</span>
        </Figure>
        <Figure label={say('Món chờ mang ra')}>{sum((t) => t.ready)}</Figure>
        <Figure label={say('Món chờ bếp')}>{sum((t) => t.waiting)}</Figure>
      </Figures>
    </div>
  )
}

async function openTable(storeId: string, tableId: string) {
  const session = await putSession(storeId, crypto.randomUUID(), { tableId })
  return session.id
}

function Seated({ table }: { table: FloorTable }) {
  if (table.joinedTo) {
    return (
      <span className="mt-auto flex items-center gap-1.5 text-foreground/80">
        <Combine aria-hidden className="size-4 shrink-0" />
        <span className="min-w-0 truncate">
          <span className="sr-only">Gộp với </span>
          {table.joinedTo}
        </span>
      </span>
    )
  }
  const { clock } = table
  const running = !!clock && !clock.stoppedAt
  const total = table.total + (running ? clock.amount : 0)
  const paid = (table.ordered || table.total > 0) && table.due <= 0 && !running
  return (
    <>
      {!table.ordered && total === 0 ? (
        <span className="pt-0.5 text-foreground/80">{say('Chưa có món')}</span>
      ) : (
        <span className="pt-0.5 font-medium text-foreground text-lg tabular-nums">
          {formatVnd(total)}
        </span>
      )}
      <span className="mt-auto flex gap-1 overflow-hidden pt-2 ">
        {clock && (
          <CountPill
            tone={running ? 'busy' : 'attention'}
            icon={running ? Timer : TimerOff}
            label={
              clock.stoppedAt ? `Đã dừng giờ lúc ${formatTime(clock.stoppedAt)}` : 'Đang tính giờ'
            }
          />
        )}
        {table.ready > 0 && (
          <CountPill
            tone="urgent"
            icon={HandPlatter}
            count={table.ready}
            label={say(`${table.ready} món chờ mang ra`)}
          />
        )}
        {table.pendingCancels > 0 && (
          <CountPill
            tone="attention"
            icon={CircleX}
            count={table.pendingCancels}
            label={say(`${table.pendingCancels} món xin hủy`)}
          />
        )}
        {table.waiting > 0 && (
          <CountPill
            tone="plain"
            icon={ChefHat}
            count={table.waiting}
            label={say(`${table.waiting} món đang chờ bếp`)}
          />
        )}
        {table.booking && (
          <CountPill
            tone="attention"
            icon={CalendarClock}
            label={`Khách đặt ${clockOf(table.booking.startsAt)}, ${table.booking.guestName}`}
          />
        )}
        {table.bills > 1 && (
          <CountPill
            tone="plain"
            icon={ReceiptText}
            count={table.bills}
            label={`${table.bills} bill`}
          />
        )}
        {paid ? (
          <CountPill
            tone="busy"
            icon={CircleCheck}
            label={table.total > 0 ? 'Đã thu đủ' : 'Không phải thu'}
          />
        ) : (
          table.billPrinted && <CountPill tone="plain" icon={Printer} label="Đã in tạm tính" />
        )}
        {table.guests && (
          <CountPill
            tone="plain"
            icon={Users}
            count={table.guests}
            label={`${table.guests} khách`}
          />
        )}
      </span>
    </>
  )
}

const needsStaff = (t: FloorTable) => t.ready > 0 || t.pendingCancels > 0
type Show = 'all' | 'needs' | 'ending' | 'seated' | 'free'
const FILTERS: {
  key: Show
  label: string
  icon?: LucideIcon
  test: (t: FloorTable) => boolean
}[] = [
  { key: 'all', label: 'Tất cả', test: () => true },
  { key: 'needs', label: 'Cần ra bàn', icon: HandPlatter, test: needsStaff },
  {
    key: 'ending',
    label: 'Sắp hết giờ',
    icon: TimerOff,
    test: (t) => !!t.buffet && phaseOf(t.buffet) !== 'RUNNING',
  },
  { key: 'seated', label: 'Có khách', icon: Users, test: (t) => !!t.sessionId },
  { key: 'free', label: 'Trống', icon: Armchair, test: (t) => !t.sessionId },
]

/** Bàn trống chìm xuống nền, có khách thì nổi lên, cần người tới thì tô ngọc và viền đậm. */
const tone = (t: FloorTable) =>
  !t.sessionId
    ? 'bg-secondary text-muted-foreground'
    : needsStaff(t)
      ? 'bg-tint inset-ring-2 inset-ring-primary'
      : 'bg-card lift-1'
