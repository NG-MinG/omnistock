import { Link } from '@tanstack/react-router'
import {
  ArrowRight,
  CalendarDays,
  Clock,
  MessageSquareText,
  Printer,
  Repeat2,
  User,
} from 'lucide-react'
import {
  putReturnDecision,
  type ReturnView,
  type StoreView,
  useGetOrderReturns,
} from '@/api/generated/api'
import { Meta } from '@/components/meta'
import { StatusPill } from '@/components/status-pill'
import { Button } from '@/components/ui/button'
import { usePrinting } from '@/features/printing/printing'
import { ReturnSlip } from '@/features/printing/slips'
import { LIVE } from '@/features/selling/labels'
import { formatDateTime, formatVnd } from '@/lib/format'
import { useAction } from '@/lib/use-action'
import { can } from '@/session/rights'
import { useTenant } from '@/session/tenant'
import { RETURN_REASONS, RETURN_STATUS } from './labels'
import { balance, exchangeText, ReturnLines } from './return-lines'

type Props = { store: StoreView; orderId: string; held: boolean }

/** Các phiếu đổi, trả của đơn này, hoặc phiếu đã sinh ra nó. Không có thì không hiện gì. */
export function OrderReturns({ store, orderId, held }: Props) {
  const found = useGetOrderReturns(store.id, orderId, { query: LIVE })
  if (!found.data?.returns.length) return null
  return (
    <section aria-label="Đổi, trả hàng" className="bleed divide-y border-b print:hidden">
      {found.data.returns.toReversed().map((r) => (
        <Ticket key={r.id} store={store} orderId={orderId} held={held} returned={r} />
      ))}
    </section>
  )
}

function Ticket({ store, orderId, held, returned: r }: Props & { returned: ReturnView }) {
  const tenant = useTenant()
  const { run, busy } = useAction()
  const printing = usePrinting()
  const { label, tone, icon } = RETURN_STATUS[r.status]
  const { exchange } = r
  // Đang đứng ở đơn đổi thì chỉ về đơn gốc, và ngược lại.
  const other = exchange && (exchange.orderId === orderId ? r.orderId : exchange.orderId)
  const rest = balance(r, held)
  const decide = (approve: boolean) =>
    run(
      'Chưa ghi được quyết định',
      () => putReturnDecision(store.id, r.id, { approve }),
      approve ? 'Đã duyệt phiếu trả hàng' : 'Đã từ chối phiếu trả hàng',
    )
  const reason = r.reason === 'OTHER' && r.note ? r.note : RETURN_REASONS[r.reason]
  return (
    <article className="pad grid gap-x-8 gap-y-3 py-4 lg:grid-cols-[minmax(0,1fr)_20rem]">
      <div className="grid min-w-0 content-start gap-3">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-muted-foreground">
          <h2 className="display text-sm text-foreground">{exchange ? 'Đổi hàng' : 'Trả hàng'}</h2>
          <StatusPill tone={tone} icon={icon}>
            {label}
          </StatusPill>
          <Meta icon={Clock} label="Lập lúc">
            {formatDateTime(r.requestedAt)}
          </Meta>
          <Meta icon={User} label="Người lập">
            {r.requestedBy}
          </Meta>
          <Meta icon={MessageSquareText} label="Lý do">
            {reason}
            {r.reason !== 'OTHER' && r.note && `: ${r.note}`}
          </Meta>
        </div>
        <ReturnLines returned={r} />
      </div>
      <div className="grid content-start gap-3">
        {exchange && other && (
          <Link
            to="/shops/$tenantId/orders/$orderId"
            params={{ tenantId: tenant.id, orderId: other }}
            search={{ store: store.id }}
            className="flex items-center gap-2.5 rounded-lg border px-3 py-2.5 transition-colors hover:border-off hover:bg-muted"
          >
            {other === r.orderId ? (
              <CalendarDays aria-hidden className="size-5 shrink-0 text-muted-foreground" />
            ) : (
              <Repeat2 aria-hidden className="size-5 shrink-0 text-muted-foreground" />
            )}
            <span className="min-w-0 flex-1 break-words">
              <span className="font-normal">
                {other === r.orderId ? `Đơn gốc ${r.orderLabel}` : `Đổi lấy ${exchange.label}`}
              </span>
              <span className="line-clamp-2 text-muted-foreground text-xs">
                {other !== r.orderId
                  ? exchangeText(r)
                  : r.soldAt && `Bán ${formatDateTime(r.soldAt)}`}
              </span>
            </span>
            <ArrowRight aria-hidden className="size-4 shrink-0 text-muted-foreground" />
          </Link>
        )}
        {r.status !== 'REJECTED' && (
          <p className="flex flex-wrap items-baseline justify-between gap-x-3 rounded-lg bg-tint px-3 py-2 text-tint-ink">
            <span>{rest.label}</span>
            <span className="display text-2xl tabular-nums">{formatVnd(rest.amount)}</span>
            {r.toDebt > 0 && r.toCustomer > 0 && (
              <span className="w-full text-xs">
                {held ? 'Đã trừ tiền sàn nợ' : 'Đã trừ nợ'} {formatVnd(r.toDebt)}
              </span>
            )}
          </p>
        )}
        {r.status !== 'REJECTED' && can(tenant, 'RETURN') && (
          <Button
            variant="secondary"
            disabled={printing.busy}
            onClick={() =>
              void printing.print({
                store,
                kind: 'RETURN',
                documentId: r.id,
                body: () => <ReturnSlip returned={r} held={held} />,
              })
            }
          >
            <Printer aria-hidden />
            In phiếu {exchange ? 'đổi' : 'trả'}
          </Button>
        )}
        {r.canDecide && (
          <div className="grid grid-cols-2 gap-2">
            <Button variant="secondary" disabled={busy} onClick={() => decide(false)}>
              Từ chối
            </Button>
            <Button disabled={busy} onClick={() => decide(true)}>
              Duyệt {formatVnd(r.amount)}
            </Button>
          </div>
        )}
      </div>
    </article>
  )
}
