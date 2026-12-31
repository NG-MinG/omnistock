import {
  Check,
  Clock,
  Flame,
  HandPlatter,
  type LucideIcon,
  Printer,
  ReceiptText,
  Undo2,
} from 'lucide-react'
import {
  type KitchenLine,
  type KitchenLineStatus as LineStatus,
  putCancelDecision,
  putLineStatuses,
  putReadyUndo,
  type StoreView,
  useGetKitchen,
  useGetStoreMenu,
} from '@/api/generated/api'
import { FilterChips } from '@/components/list-toolbar'
import { PageHeader } from '@/components/page-header'
import { LoadError, LoadingPage } from '@/components/page-states'
import { StatusPill } from '@/components/status-pill'
import { Button } from '@/components/ui/button'
import { atStation } from '@/features/printing/kitchen-dialog'
import { usePrinting } from '@/features/printing/printing'
import { KitchenSlip } from '@/features/printing/slips'
import { elapsed } from '@/lib/format'
import { useAction } from '@/lib/use-action'
import { useClock } from '@/lib/use-clock'
import { can } from '@/session/rights'
import { useRules } from '@/session/rules'
import { useTenant } from '@/session/tenant'
import { LIVE_KITCHEN } from './labels'
import { Extras } from './order-taking'

type Lane = { statuses: LineStatus[]; icon: LucideIcon; title: string; empty: string }
const READY: Lane = {
  statuses: ['READY'],
  icon: HandPlatter,
  title: 'Chờ mang ra',
  empty: 'Không có món chờ.',
}
const LANES: Lane[] = [
  { statuses: ['SENT'], icon: ReceiptText, title: 'Mới gọi', empty: 'Không có món mới.' },
  { statuses: ['PREPARING'], icon: Flame, title: 'Đang nấu', empty: 'Chưa nấu món nào.' },
  READY,
]
/** Bếp chỉ bấm một lần khi nấu xong. */
const SHORT_LANES: Lane[] = [
  { statuses: ['SENT', 'PREPARING'], icon: Flame, title: 'Cần nấu', empty: 'Không có món mới.' },
  READY,
]
/** Không ai ghi "đã mang ra" thì món xong tự rời màn hình, kẻo cột dài mãi tới lúc đóng bàn. */
const READY_SHOWN = 10 * 60_000

type Props = {
  store: StoreView
  /** Khu đang xem, nằm trên địa chỉ để máy ở bar tải lại vẫn đúng khu. Trống là tất cả. */
  station: string | undefined
  onStation: (station: string | undefined) => void
}

export function KitchenPage({ store, station, onStation }: Props) {
  useClock()
  const { cookStart, serveFirst } = useRules(store.id)
  const menu = useGetStoreMenu(store.id)
  const kitchen = useGetKitchen(store.id, { query: LIVE_KITCHEN })
  if (kitchen.isPending) return <LoadingPage shape="lanes" />
  if (kitchen.isError && !kitchen.data) {
    return <LoadError error={kitchen.error} retry={() => void kitchen.refetch()} />
  }
  // Lấy cả từ thực đơn: khu đang rảnh vẫn phải có nút để chọn.
  const stations = [
    ...new Set([
      ...(menu.data?.categories.flatMap((c) => c.items.flatMap((i) => i.station ?? [])) ?? []),
      ...kitchen.data.flatMap((l) => l.station ?? []),
      ...(station ? [station] : []),
    ]),
  ].sort((a, b) => a.localeCompare(b, 'vi'))
  // Món chưa chia thì khu nào cũng thấy, để không món nào bị sót.
  const at = (where: string | undefined) => atStation(kitchen.data, where)
  const waiting = (where?: string) =>
    at(where)
      .filter((l) => l.status !== 'READY')
      .reduce((sum, l) => sum + l.quantity, 0)
  const shown = at(station).filter(
    (l) => serveFirst || !l.readyAt || Date.now() - Date.parse(l.readyAt) < READY_SHOWN,
  )
  const lanes = cookStart ? LANES : SHORT_LANES
  return (
    <>
      <PageHeader title="Bếp" />
      {(stations.length > 1 || station) && (
        <div className="bleed pad border-b py-2.5">
          <FilterChips
            label="Khu"
            filters={[
              { key: '', label: 'Tất cả', count: waiting() },
              ...stations.map((s) => ({ key: s, label: s, count: waiting(s) })),
            ]}
            filter={station ?? ''}
            onFilter={(key) => onStation(key || undefined)}
          />
        </div>
      )}
      <div
        className={`fill bleed grid flex-1 grid-cols-1 max-md:content-start max-md:divide-y ${lanes.length === 3 ? 'md:grid-cols-3' : 'md:grid-cols-[2fr_1fr]'} md:divide-x md:overflow-clip md:rounded-b-tile`}
      >
        {lanes.map(({ statuses, icon: Icon, title, empty }) => {
          const lines = shown.filter((l) => statuses.includes(l.status))
          return (
            <section
              key={title}
              aria-label={title}
              className="min-w-0 bg-muted px-4 py-4 md:max-lg:px-2.5 md:first:pl-(--pad) md:last:pr-(--pad)"
            >
              <h2 className="display flex items-center justify-between text-sm">
                <span className="flex items-center gap-2">
                  <Icon aria-hidden className="size-5 text-muted-foreground md:max-lg:hidden" />
                  {title}
                </span>
                <span
                  key={lines.reduce((sum, l) => sum + l.quantity, 0)}
                  className="tick min-w-7 rounded-full bg-tint px-2 text-center text-tint-ink tabular-nums"
                >
                  {lines.reduce((sum, l) => sum + l.quantity, 0)}
                </span>
              </h2>
              {lines.length === 0 && <p className="py-3 text-muted-foreground">{empty}</p>}
              <ul
                className={`grid grid-cols-1 items-start gap-3 pt-3 ${!cookStart && !statuses.includes('READY') ? 'lg:grid-cols-2' : ''}`}
              >
                {ticketsOf(lines).map((ticket) => (
                  <Ticket
                    key={`${ticket[0]?.orderId} ${ticket[0]?.roundId}`}
                    store={store}
                    lines={ticket}
                    round={at(station).filter((l) => l.roundId === ticket[0]?.roundId)}
                    station={station}
                    cookStart={cookStart}
                  />
                ))}
              </ul>
            </section>
          )
        })}
      </div>
    </>
  )
}

/** Các món cùng đơn, cùng lượt gọi, cùng chặng: bếp cầm lên và làm một lượt. */
function ticketsOf(lines: KitchenLine[]): KitchenLine[][] {
  const tickets = new Map<string, KitchenLine[]>()
  for (const l of lines) {
    const key = `${l.orderId} ${l.roundId}`
    tickets.set(key, [...(tickets.get(key) ?? []), l])
  }
  return [...tickets.values()]
}

type TicketProps = {
  store: StoreView
  lines: KitchenLine[]
  /** Cả lượt gọi ở khu đang xem, để giấy có đủ món dù mỗi món một chặng. */
  round: KitchenLine[]
  station: string | undefined
  cookStart: boolean
}

function Ticket({ store, lines, round, station, cookStart }: TicketProps) {
  const printing = usePrinting()
  const { run, busy } = useAction()
  const cooks = can(useTenant(), 'COOK')
  const [first] = lines
  if (!first) return null
  const alone = lines.length === 1
  // Món đang xin hủy phải trả lời riêng: bấm cả phiếu mà cuốn theo thì hết đường hủy.
  const whole = alone ? lines : lines.filter((l) => !l.cancelRequestId)
  const starting = first.status === 'SENT' && cookStart
  const next = starting ? 'PREPARING' : 'READY'
  const NextIcon = starting ? Flame : Check
  const move = (moved: KitchenLine[]) =>
    run('Chưa ghi được', () =>
      putLineStatuses(store.id, first.orderId, { lineIds: moved.map((l) => l.id), status: next }),
    )
  const undo = ({ id, readyAt, name, orderLabel }: KitchenLine) =>
    readyAt &&
    run(
      'Chưa hoàn tác được',
      () => putReadyUndo(store.id, id, { readyAt }),
      `${name}, ${orderLabel}: về ${cookStart ? 'Đang nấu' : 'Cần nấu'}`,
    )
  return (
    <li
      className={`rise rounded-tile bg-card p-3.5 lift-1 lg:p-4 ${lines.some((l) => l.cancelRequestId) ? 'inset-ring-2 inset-ring-gone-ink' : ''}`}
    >
      <div className="flex flex-wrap items-start justify-between gap-x-2 gap-y-1">
        <span className="display min-w-0 break-words text-sm text-muted-foreground">
          {first.orderLabel}
        </span>
        <span className="flex items-center gap-1">
          <Waited since={first.sentAt} done={first.status === 'READY'} />
          {cooks && (
            <Button
              variant="ghost"
              size="icon"
              className="-my-2 -mr-2 text-muted-foreground"
              title="In phiếu bếp"
              disabled={printing.busy}
              onClick={() =>
                void printing.print({
                  store,
                  kind: 'KITCHEN',
                  documentId: first.roundId,
                  part: station,
                  body: () => (
                    <KitchenSlip
                      label={first.orderLabel}
                      sentAt={first.sentAt}
                      station={station}
                      lines={round}
                    />
                  ),
                })
              }
            >
              <Printer aria-hidden />
              <span className="sr-only">In phiếu bếp, {first.orderLabel}</span>
            </Button>
          )}
        </span>
      </div>
      <ul className={alone ? '' : 'divide-y'}>
        {lines.map((l) => {
          const what = `${l.name}, ${l.orderLabel}`
          return (
            <li key={l.id} className="py-1.5">
              <div className="flex items-start gap-2">
                <div className="min-w-0 flex-1">
                  <p className={`display break-words ${alone ? 'text-lg lg:text-2xl' : 'text-lg'}`}>
                    {l.quantity}× {l.name}
                  </p>
                  <div className="text-base [&_span]:text-base [&_span]:text-foreground">
                    <Extras options={l.options} note={l.note} />
                  </div>
                </div>
                {cooks && !alone && l.status !== 'READY' && (
                  <Button
                    size="icon-lg"
                    variant="secondary"
                    className="shrink-0"
                    disabled={busy}
                    onClick={() => move([l])}
                  >
                    <NextIcon aria-hidden />
                    <span className="sr-only">
                      {starting ? 'Bắt đầu nấu' : 'Nấu xong'} {what}
                    </span>
                  </Button>
                )}
                {cooks && !alone && l.canUndoReady && (
                  <Button
                    size="icon-lg"
                    variant="secondary"
                    className="shrink-0"
                    disabled={busy}
                    onClick={() => undo(l)}
                  >
                    <Undo2 aria-hidden />
                    <span className="sr-only">Hoàn tác {what}</span>
                  </Button>
                )}
              </div>
              {l.cancelRequestId && <CancelAsked store={store} line={l} id={l.cancelRequestId} />}
            </li>
          )
        })}
      </ul>
      {cooks && first.status !== 'READY' && whole.length > 0 && (
        <Button
          size="lg"
          className="mt-2 w-full"
          variant={starting ? 'secondary' : 'default'}
          disabled={busy}
          onClick={() => move(whole)}
        >
          <NextIcon aria-hidden className={starting ? 'md:max-lg:hidden' : ''} />
          {starting
            ? alone
              ? 'Bắt đầu nấu'
              : 'Nấu cả phiếu'
            : alone
              ? 'Nấu xong'
              : 'Xong cả phiếu'}
          <span className="sr-only">
            {' '}
            {alone && `${first.name}, `}
            {first.orderLabel}
          </span>
        </Button>
      )}
      {cooks && alone && first.canUndoReady && (
        <Button
          size="lg"
          className="mt-2 w-full"
          variant="secondary"
          disabled={busy}
          onClick={() => undo(first)}
        >
          <Undo2 aria-hidden />
          Hoàn tác
          <span className="sr-only">
            {' '}
            {first.name}, {first.orderLabel}
          </span>
        </Button>
      )}
    </li>
  )
}

function CancelAsked({ store, line, id }: { store: StoreView; line: KitchenLine; id: string }) {
  const { run, busy } = useAction()
  const answers = line.status === 'SENT' && can(useTenant(), 'CANCEL_DECIDE')
  const decide = (approve: boolean) =>
    run('Chưa ghi được', () => putCancelDecision(store.id, id, { approve }))
  return (
    <div className="grid gap-2 pt-2">
      <p className="font-medium text-gone-ink">
        {answers ? 'Xin hủy món này' : 'Xin hủy, chờ quản lý duyệt'}
      </p>
      {answers && (
        <div className="grid gap-2 xl:grid-cols-2">
          <Button
            className="h-auto min-h-10 whitespace-normal py-1.5"
            variant="secondary"
            disabled={busy}
            onClick={() => decide(true)}
          >
            Chưa nấu, cho hủy
          </Button>
          <Button
            className="h-auto min-h-10 whitespace-normal py-1.5"
            variant="secondary"
            disabled={busy}
            onClick={() => decide(false)}
          >
            Không hủy
          </Button>
        </div>
      )}
    </div>
  )
}

/** Món chờ lâu thì nhãn đậm dần, để bếp biết làm món nào trước. */
function Waited({ since, done }: { since: string; done: boolean }) {
  const minutes = (Date.now() - Date.parse(since)) / 60_000
  const tone = done || minutes < 10 ? 'plain' : minutes < 20 ? 'attention' : 'urgent'
  return (
    <StatusPill tone={tone} icon={Clock}>
      {elapsed(since) ?? 'vừa gọi'}
    </StatusPill>
  )
}
