import type { CartLine } from '@omnistock/shared/cart'
import { formatVnd } from '@omnistock/shared/format'
import {
  Ban,
  CircleCheck,
  Hourglass,
  type LucideIcon,
  Plus,
  ReceiptText,
  ShieldCheck,
  Timer,
  TimerOff,
} from 'lucide-react'
import type { ReactNode } from 'react'
import type {
  GuestClock,
  GuestLine,
  GuestLineStatus,
  GuestMenu,
  GuestOrder,
  GuestTable,
  OwnRound,
  RequestedItem,
} from '@/api/generated/api'
import { Button } from '@/components/button'
import { orderAgain } from './again'
import { ClosedBill, ReportLink } from './bill-report'

/** Các chặng ở bếp, theo thứ tự: làm tới đâu thì thanh đầy tới đó. */
const STEPS = ['SENT', 'PREPARING', 'READY'] as const satisfies GuestLineStatus[]
const STEP_NAME: Record<(typeof STEPS)[number], string> = {
  SENT: 'Chờ bếp',
  PREPARING: 'Đang nấu',
  READY: 'Sắp mang ra',
}

type Props = {
  table: GuestTable
  menu: GuestMenu
  busy: boolean
  onBill: () => void
  onReport: () => void
  onAgain: ((line: Omit<CartLine, 'key'>) => void) | undefined
  onMenu: () => void
}

export function TableOrder({ table, menu, busy, onBill, onReport, onAgain, onMenu }: Props) {
  const { order, latestRound, bill } = table
  const lines = order?.lines ?? []
  const having = (...status: GuestLineStatus[]) => lines.filter((l) => status.includes(l.status))
  const group = { menu, onAgain }
  return (
    <div className="grid grid-cols-1 gap-4">
      <div aria-live="polite" className="empty:hidden">
        {latestRound && <RoundNews round={latestRound} />}
      </div>
      <Running clocks={table.clocks} />
      <Lines title="Đang chờ" icon={Hourglass} lines={having(...STEPS)} {...group} />
      <Lines title="Đã mang ra" icon={CircleCheck} lines={having('SERVED')} {...group} />
      <Lines title="Đã hủy" icon={Ban} lines={having('VOIDED')} {...group} />
      {order && lines.length > 0 && (
        <Bill order={order}>
          {table.open && (
            <Button
              look="soft"
              className="mt-4 w-full"
              disabled={busy || table.calls.includes('BILL')}
              onClick={onBill}
            >
              <ReceiptText aria-hidden className="size-5" />
              {table.calls.includes('BILL') ? 'Đã báo, chờ chút' : 'Xin tính tiền'}
            </Button>
          )}
          {bill && (
            <div className="-mb-2 pt-2">
              <ReportLink bill={bill} onReport={onReport} />
            </div>
          )}
        </Bill>
      )}
      {bill?.closedAt && <ClosedBill bill={bill} onReport={onReport} />}
      {!order && !latestRound && !bill && (
        <div className="grid justify-items-center gap-4 py-12 text-center text-muted-foreground">
          <ReceiptText aria-hidden className="size-10 text-primary" strokeWidth={1.5} />
          <p className="max-w-80">
            {table.open && onAgain
              ? 'Bạn chưa gọi món từ điện thoại này. Món nhân viên ghi giúp sẽ hiện sau khi lượt đầu của bạn được xác nhận.'
              : 'Bàn chưa gọi món nào.'}
          </p>
          <Button onClick={onMenu}>Xem món</Button>
        </div>
      )}
      <p className="flex gap-2 text-muted-foreground text-sm">
        <ShieldCheck aria-hidden className="mt-0.5 size-4 shrink-0" />
        <span>
          Trả tiền trực tiếp cho nhân viên. Trang này không bao giờ hỏi mật khẩu, mã OTP hay số thẻ.
        </span>
      </p>
    </div>
  )
}

/** Đồng hồ còn chạy: chưa nằm trong tạm tính bên dưới nên phải nói riêng. */
function Running({ clocks }: { clocks: GuestClock[] }) {
  const running = clocks.filter((c) => !c.stoppedAt)
  if (running.length === 0) return null
  return (
    <section aria-label="Tiền giờ" className="sheet px-4">
      <ul className="divide-y">
        {running.map((c) => (
          <li key={c.tableName + c.startedAt} className="flex items-center gap-3 py-3">
            <Timer aria-hidden className="size-5 shrink-0 text-primary" />
            <span className="min-w-0 flex-1">
              <span className="block truncate font-medium">{c.tableName}</span>
              <span className="text-muted-foreground text-sm">
                Tính giờ từ {TIME.format(new Date(c.startedAt))}
              </span>
            </span>
            <span className="shrink-0 text-right font-medium tabular-nums">
              {formatVnd(c.amount)}
              <span className="block font-normal text-muted-foreground text-sm">tới lúc này</span>
            </span>
          </li>
        ))}
      </ul>
    </section>
  )
}
export const TIME = new Intl.DateTimeFormat('vi-VN', {
  hour: '2-digit',
  minute: '2-digit',
  timeZone: 'Asia/Ho_Chi_Minh',
})

function Lines(props: {
  title: string
  icon: LucideIcon
  lines: GuestLine[]
  menu: GuestMenu
  onAgain: ((line: Omit<CartLine, 'key'>) => void) | undefined
}) {
  const { title, icon: Icon, lines, menu, onAgain } = props
  if (lines.length === 0) return null
  return (
    <section aria-label={title} className="sheet px-4">
      <h2 className="display flex items-center gap-2 pt-3.5 pb-1 text-lg">
        <Icon aria-hidden className="size-5 text-primary" />
        {title}
        <span className="font-normal text-base text-muted-foreground tabular-nums">
          {lines.length}
        </span>
      </h2>
      <ul className="divide-y">
        {lines.map((l) => {
          const gone = l.status === 'VOIDED'
          const again = gone || !onAgain ? null : orderAgain(menu, l)
          return (
            <Line
              key={l.id}
              line={l}
              amount={gone ? undefined : l.amount}
              quiet={gone}
              action={
                again &&
                onAgain && (
                  <button
                    type="button"
                    aria-label={`Gọi thêm ${l.name}`}
                    onClick={() => onAgain(again)}
                    className="-mr-2 -mb-2 inline-flex min-h-11 items-center gap-1 rounded-lg px-2 font-normal text-primary text-sm"
                  >
                    <Plus aria-hidden className="size-4.5" />
                    Gọi thêm
                  </button>
                )
              }
            >
              <Progress status={l.status} />
              {l.gift && !gone && (
                <span className="mt-1.5 inline-block rounded-paper bg-tint px-2 py-0.5 text-sm text-tint-ink">
                  Quán tặng
                </span>
              )}
            </Line>
          )
        })}
      </ul>
    </section>
  )
}

function Progress({ status }: { status: GuestLineStatus }) {
  const at = (STEPS as readonly GuestLineStatus[]).indexOf(status)
  const step = STEPS[at]
  if (!step) return null
  return (
    <span className="flex items-center gap-2.5 pt-1.5 font-normal text-sm text-tint-ink">
      <span aria-hidden className="flex w-24 gap-1">
        {STEPS.map((s, i) => (
          <span
            key={s}
            className={`h-1.5 flex-1 rounded-full transition-colors duration-500 ${i <= at ? 'bg-primary' : 'bg-secondary'}`}
          />
        ))}
      </span>
      {STEP_NAME[step]}
    </span>
  )
}

function Bill({ order, children }: { order: GuestOrder; children: ReactNode }) {
  const extra = [
    { label: 'Đã giảm', amount: -order.discount },
    { label: 'Phí dịch vụ', amount: order.serviceFee },
    { label: 'Phụ thu bàn', amount: order.surcharge },
    { label: 'Tiền giờ', amount: order.timeCharge },
  ].filter((e) => e.amount !== 0)
  return (
    <section aria-label="Tạm tính" className="sheet p-4">
      <dl className="grid grid-cols-[1fr_auto] items-baseline gap-y-1.5 [&>dd]:text-right [&>dd]:tabular-nums">
        {extra.map((e) => (
          <div key={e.label} className="contents">
            <dt className="text-muted-foreground">{e.label}</dt>
            <dd className="text-right tabular-nums">
              {e.amount < 0 && '−'}
              {formatVnd(Math.abs(e.amount))}
            </dd>
          </div>
        ))}
        <dt className="font-medium">Tổng</dt>
        <dd className="display text-2xl">
          <span key={order.total} className="tick">
            {formatVnd(order.total)}
          </span>
        </dd>
        {order.due !== order.total && (
          <>
            <dt className="font-medium">Còn phải trả</dt>
            <dd className="font-medium">{formatVnd(Math.max(0, order.due))}</dd>
          </>
        )}
      </dl>
      {children}
    </section>
  )
}

const NEWS: Record<Exclude<OwnRound['state'], 'ACCEPTED'>, [LucideIcon, string, string]> = {
  WAITING: [
    Hourglass,
    'bg-warn text-warn-ink',
    'Đã gửi, chờ nhân viên xác nhận. Bếp chưa làm các món này.',
  ],
  REJECTED: [
    Ban,
    'bg-gone text-gone-ink',
    'Quán chưa nhận lượt gọi này. Hỏi nhân viên giúp bạn nhé.',
  ],
  EXPIRED: [
    TimerOff,
    'bg-gone text-gone-ink',
    'Lượt gọi này đã hết hiệu lực. Còn muốn dùng thì gọi lại nhé.',
  ],
}

function RoundNews({ round }: { round: OwnRound }) {
  if (round.state === 'ACCEPTED') return null
  const [Icon, tone, text] = NEWS[round.state]
  return (
    <section aria-label="Lượt vừa gửi" className="sheet rise overflow-hidden">
      <p className={`flex gap-3 px-4 py-3 font-medium ${tone}`}>
        <Icon aria-hidden className="mt-0.5 size-5 shrink-0" />
        <span>{text}</span>
      </p>
      <ul className="divide-y px-4">
        {round.lines.map((l, i) => (
          <Line key={i} line={l} amount={l.amount} />
        ))}
      </ul>
    </section>
  )
}

function Line(props: {
  line: Omit<RequestedItem, 'amount'>
  amount: number | undefined
  quiet?: boolean
  action?: ReactNode
  children?: ReactNode
}) {
  const { name, options, note, quantity, inTicket } = props.line
  return (
    <li className={`flex gap-3 py-3 ${props.quiet ? 'text-muted-foreground' : ''}`}>
      <span className="font-medium tabular-nums">{quantity}×</span>
      <span className="min-w-0 flex-1">
        <span className={`block font-normal ${props.quiet ? 'line-through' : ''}`}>{name}</span>
        {(options.length > 0 || note) && (
          <span className="block text-muted-foreground text-sm">
            {[...options, note && `Ghi chú: ${note}`].filter(Boolean).join(', ')}
          </span>
        )}
        {props.children}
      </span>
      <span className="flex shrink-0 flex-col items-end">
        {props.amount !== undefined && (
          <span className="font-normal tabular-nums">
            {inTicket && props.amount === 0 ? 'Trong vé' : formatVnd(props.amount)}
          </span>
        )}
        {props.action}
      </span>
    </li>
  )
}
