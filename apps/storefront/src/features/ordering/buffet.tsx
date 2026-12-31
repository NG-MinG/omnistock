import { formatVnd } from '@omnistock/shared/format'
import { Hourglass, Ticket } from 'lucide-react'
import type { Buffet, GuestBuffet } from '@/api/generated/api'
import { Bar } from '@/components/bar'
import { isTaking, minutesLeft } from './table-menu'

/** Vé của bàn và thời gian còn lại. Vé không giới hạn giờ thì chỉ có tên vé. */
export function BuffetBar({ buffet }: { buffet: Buffet }) {
  const left = minutesLeft(buffet)
  if (!isTaking(buffet)) {
    return <Bar icon={Hourglass}>Hết giờ gọi món theo vé. Món khác vẫn gọi được.</Bar>
  }
  const soon = !!buffet.soonAt && Date.parse(buffet.now) >= Date.parse(buffet.soonAt)
  return (
    <section aria-label="Vé của bàn">
      <Bar icon={soon ? Hourglass : Ticket} tone={soon ? 'attention' : 'plain'} silent>
        {buffet.plan}
        {left !== null && `, còn ${left} phút`}
      </Bar>
    </section>
  )
}

/** Khách chỉ xem giá vé; mua thì qua nhân viên. */
export function BuffetOffers({ buffets }: { buffets: GuestBuffet[] }) {
  return (
    <section aria-label="Vé buffet" className="sheet mb-6 p-4">
      <ul className="grid gap-3">
        {buffets.map((b) => (
          <li key={b.id}>
            <p className="flex items-baseline justify-between gap-3">
              <span className="display min-w-0 break-words">{b.name}</span>
              <span className="shrink-0 text-muted-foreground text-sm">
                {b.minutes ? `${b.minutes} phút` : 'không giới hạn giờ'}
              </span>
            </p>
            <ul>
              {b.tickets.map((t) => (
                <li key={t.name} className="flex justify-between gap-3 pt-1">
                  <span className="min-w-0 break-words">{t.name}</span>
                  <span className="shrink-0 font-medium tabular-nums">{formatVnd(t.price)}</span>
                </li>
              ))}
            </ul>
          </li>
        ))}
      </ul>
      <p className="mt-3 border-t pt-3 text-muted-foreground text-sm">Gọi nhân viên để mua vé.</p>
    </section>
  )
}
