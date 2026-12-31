import { Link } from '@tanstack/react-router'
import { Armchair, Banknote, BellRing, Clock, Hand } from 'lucide-react'
import {
  putCallDone,
  putGuestDecision,
  type StoreView,
  useGetGuestRequests,
  type WaitingCall,
  type WaitingRound,
} from '@/api/generated/api'
import { Meta } from '@/components/meta'
import { NOTICE_LINK, Notice } from '@/components/notice'
import { StatusPill } from '@/components/status-pill'
import { Button } from '@/components/ui/button'
import { formatTime, formatVnd } from '@/lib/format'
import { useAction } from '@/lib/use-action'
import { can } from '@/session/rights'
import { useTenant } from '@/session/tenant'
import { LIVE } from './labels'
import { Extras } from './order-taking'

const CALLS: Record<WaitingCall['kind'], string> = {
  STAFF: 'Gọi nhân viên',
  BILL: 'Xin tính tiền',
}
const CALL_ICONS = { STAFF: Hand, BILL: Banknote }

/** Khách quét QR đang chờ. Trống thì không hiện gì; mất mạng thì sơ đồ bàn đã báo. */
export function GuestRequestList({ store }: { store: StoreView }) {
  const answers = can(useTenant(), 'GUEST_ROUND')
  const requests = useGetGuestRequests(store.id, { query: { ...LIVE, enabled: answers } })
  const { run, busy } = useAction()
  const { rounds = [], calls = [] } = requests.data ?? {}

  const decide = (round: WaitingRound, approve: boolean) =>
    run(
      `Chưa xử lý được lượt của ${round.tableName}`,
      () => putGuestDecision(store.id, round.id, { approve }),
      approve ? `${round.tableName}: đã gửi bếp` : `${round.tableName}: đã báo khách là không nhận`,
    )

  if (rounds.length + calls.length === 0) return null
  return (
    <section aria-label="Khách đang chờ" className="bleed rise border-b bg-accent">
      <h2 className="display pad flex items-center gap-2 pt-4 pb-1 text-sm">
        <BellRing aria-hidden className="size-4.5 text-muted-foreground" />
        Khách đang chờ
      </h2>
      <ul className="divide-y divide-line-strong/60">
        {calls.map((c) => (
          <li key={c.id} className={`rise ${WAITING}`}>
            <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1 xl:col-span-2">
              <strong className="display min-w-0 break-words text-lg">{c.tableName}</strong>
              <StatusPill tone="attention" icon={CALL_ICONS[c.kind]}>
                {CALLS[c.kind]}
              </StatusPill>
              <Meta icon={Clock} label="lúc">
                {formatTime(c.createdAt)}
              </Meta>
            </div>
            <div className="flex">
              <Button
                variant="outline"
                disabled={busy}
                onClick={() => run('Chưa ghi được', () => putCallDone(store.id, c.id))}
              >
                Đã tới<span className="sr-only"> {c.tableName}</span>
              </Button>
            </div>
          </li>
        ))}
        {rounds.map((r) => (
          <li key={r.id} className={`rise ${WAITING}`}>
            <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1">
              <strong className="display min-w-0 break-words text-lg">{r.tableName}</strong>
              {!r.sessionId && (
                <span title="Xem có khách ngồi chưa rồi hãy nhận">
                  <StatusPill tone="attention" icon={Armchair}>
                    Bàn chưa mở
                  </StatusPill>
                </span>
              )}
              <Meta icon={Clock} label="gọi lúc">
                {formatTime(r.createdAt)}
              </Meta>
              <span className="font-medium tabular-nums">{formatVnd(r.total)}</span>
            </div>
            <ul className="min-w-0">
              {r.lines.map((l) => (
                <li
                  key={[l.name, ...l.options, l.note, l.quantity].join('|')}
                  className="flex gap-2 py-0.5"
                >
                  <span className="font-medium tabular-nums">{l.quantity}×</span>
                  <span className="min-w-0 break-words">
                    {l.name}
                    <Extras options={l.options} note={l.note} />
                  </span>
                </li>
              ))}
            </ul>
            <div className="flex flex-wrap gap-2 xl:flex-row-reverse">
              <Button disabled={busy} onClick={() => decide(r, true)}>
                {r.sessionId ? 'Nhận, gửi bếp' : 'Mở bàn, gửi bếp'}
                <span className="sr-only"> {r.tableName}</span>
              </Button>
              <Button variant="outline" disabled={busy} onClick={() => decide(r, false)}>
                Không nhận<span className="sr-only"> {r.tableName}</span>
              </Button>
            </div>
          </li>
        ))}
      </ul>
    </section>
  )
}

/** Bàn nào, gọi gì, làm gì: ba cột thẳng hàng giữa các dòng. */
const WAITING =
  'pad grid items-start gap-x-6 gap-y-3 py-3 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto]'

/** Đang xem một bàn thì chỉ nhắc một dòng, để không đẩy món đang ghi xuống dưới. */
export function GuestRequestReminder({ store }: { store: StoreView }) {
  const tenant = useTenant()
  const { data } = useGetGuestRequests(store.id, {
    query: { ...LIVE, enabled: can(tenant, 'GUEST_ROUND') },
  })
  const waiting = [...(data?.rounds ?? []), ...(data?.calls ?? [])]
  if (waiting.length === 0) return null
  const tables = [...new Set(waiting.map((w) => w.tableName))]
  return (
    <Notice
      icon={BellRing}
      action={
        <Link
          to="/shops/$tenantId/tables"
          params={{ tenantId: tenant.id }}
          search={{ store: store.id }}
          className={NOTICE_LINK}
        >
          Xem ở sơ đồ bàn
        </Link>
      }
    >
      Khách đang chờ: {tables.join(', ')}
    </Notice>
  )
}
