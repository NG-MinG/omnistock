import { Hourglass, Ticket, TimerOff } from 'lucide-react'
import { useState } from 'react'
import {
  type Buffet,
  type OrderView,
  type SessionView,
  type StoreView,
  useGetStoreMenu,
} from '@/api/generated/api'
import { MoreMenu } from '@/components/more-menu'
import { StatusPill } from '@/components/status-pill'
import { Button } from '@/components/ui/button'
import { say } from '@/lib/wording'
import { can } from '@/session/rights'
import { useRules } from '@/session/rules'
import { useTenant } from '@/session/tenant'
import { isTaking, minutesLeft, phaseOf, ticketsShort } from './buffet'
import { ExtendDialog, TicketDialog } from './buffet-dialogs'

type Props = { store: StoreView; session: SessionView; order: OrderView }

/** Vé của bàn: loại nào, đủ vé chưa, còn bao lâu. Bàn chưa có vé thì chỉ có nút bán. */
export function BuffetStrip({ store, session, order }: Props) {
  const tenant = useTenant()
  const rules = useRules(store.id)
  const buffet = session.buffet ?? null
  const offered = !rules.hidden.includes('SHOW_BUFFET')
  const sells = can(tenant, 'ORDER')
  const menu = useGetStoreMenu(store.id, { query: { enabled: !!buffet || offered } }).data
  const [doing, setDoing] = useState<'sell' | 'change' | 'extend'>()
  const plans = menu?.buffets ?? []
  if (!buffet && (!offered || !sells || plans.length === 0)) return null
  const short = ticketsShort(session.guests, buffet)
  const extend =
    buffet?.endsAt && can(tenant, 'BUFFET_EXTEND')
      ? [{ label: 'Thêm giờ', icon: Hourglass, onClick: () => setDoing('extend') }]
      : []
  const urgent = !!buffet && phaseOf(buffet) !== 'RUNNING' && extend.length > 0
  return (
    <section
      aria-label="Vé buffet"
      className="bleed pad flex min-h-13 items-center gap-3 border-b py-2 print:hidden"
    >
      <Ticket
        aria-hidden
        className={`size-5 shrink-0 ${buffet ? 'text-primary' : 'text-muted-foreground'}`}
      />
      {buffet ? (
        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-3 gap-y-1">
          <span className="min-w-0 truncate font-medium" title={buffet.plan}>
            {buffet.plan}
          </span>
          <span
            className={`shrink-0 tabular-nums ${short > 0 ? 'text-muted-foreground max-sm:rounded-paper max-sm:bg-warn max-sm:px-2 max-sm:text-sm max-sm:text-warn-ink' : 'text-muted-foreground'}`}
          >
            {session.guests ? `${session.guests} khách, ` : ''}
            {buffet.tickets} vé
          </span>
          {short > 0 && (
            <span className="max-sm:sr-only">
              <StatusPill tone="attention">Thiếu {short} vé</StatusPill>
            </span>
          )}
          <TimeLeft buffet={buffet} />
        </div>
      ) : (
        <span className="min-w-0 flex-1 text-muted-foreground">Chưa có vé buffet</span>
      )}
      {!buffet || short > 0 ? (
        sells && (
          <Button variant="soft" onClick={() => setDoing('sell')}>
            {buffet ? (
              <span>
                Bán thêm<span className="max-sm:sr-only"> vé</span>
              </span>
            ) : (
              'Bán vé'
            )}
          </Button>
        )
      ) : urgent ? (
        <Button variant="soft" onClick={() => setDoing('extend')}>
          Thêm giờ
        </Button>
      ) : null}
      {buffet && (sells || extend.length > 0) && (
        <MoreMenu
          label="Việc khác với vé"
          items={[
            ...(sells
              ? [{ label: 'Bán thêm vé', icon: Ticket, onClick: () => setDoing('sell') }]
              : []),
            ...(sells && plans.some((p) => p.id !== buffet.planId)
              ? [{ label: 'Đổi loại vé', icon: Ticket, onClick: () => setDoing('change') }]
              : []),
            ...extend,
          ]}
        />
      )}
      {menu && (doing === 'sell' || doing === 'change') && (
        <TicketDialog
          {...{ store, session, order, menu, buffet }}
          changing={doing === 'change'}
          onClose={() => setDoing(undefined)}
        />
      )}
      {buffet && doing === 'extend' && (
        <ExtendDialog
          store={store}
          orderId={session.orderId}
          buffet={buffet}
          onClose={() => setDoing(undefined)}
        />
      )}
    </section>
  )
}

function TimeLeft({ buffet }: { buffet: Buffet }) {
  const left = minutesLeft(buffet)
  if (left === null) return null
  const phase = phaseOf(buffet)
  if (phase === 'OVER') {
    return (
      <StatusPill tone="attention" icon={TimerOff}>
        Hết giờ
      </StatusPill>
    )
  }
  return (
    <>
      {phase === 'SOON' ? (
        <StatusPill tone="attention" icon={Hourglass}>
          <span className="max-sm:sr-only">Sắp hết giờ, </span>còn {left} phút
        </StatusPill>
      ) : (
        <span className="shrink-0 text-muted-foreground tabular-nums">còn {left} phút</span>
      )}
      {!isTaking(buffet) && (
        <span className="shrink-0 text-muted-foreground">{say('đã ngừng nhận món theo vé')}</span>
      )}
    </>
  )
}
