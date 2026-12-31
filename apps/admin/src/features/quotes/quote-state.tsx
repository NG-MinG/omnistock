import { Ban, CircleCheck, Clock, Hourglass, type LucideIcon, Truck } from 'lucide-react'
import type { QuoteEntryState } from '@/api/generated/api'
import { StatusPill, type Tone } from '@/components/status-pill'

const STATES: Record<QuoteEntryState, { label: string; tone: Tone; icon: LucideIcon }> = {
  WAITING: { label: 'Chưa giao', tone: 'plain', icon: Hourglass },
  PARTLY: { label: 'Đang giao', tone: 'busy', icon: Truck },
  EXPIRED: { label: 'Quá hạn', tone: 'attention', icon: Clock },
  DONE: { label: 'Giao đủ', tone: 'plain', icon: CircleCheck },
  CLOSED: { label: 'Đã kết thúc', tone: 'gone', icon: Ban },
}

export function QuoteStatePill({ state }: { state: QuoteEntryState }) {
  const { label, tone, icon } = STATES[state]
  return (
    <StatusPill tone={tone} icon={icon}>
      {label}
    </StatusPill>
  )
}

/** Đã giao bao nhiêu phần. Con số chính luôn nằm cạnh thước. */
export function DeliveredBar({ delivered, total }: { delivered: number; total: number }) {
  return (
    <span aria-hidden className="block h-1.5 overflow-hidden rounded-full bg-secondary">
      <span
        className="block h-full rounded-full bg-chart"
        style={{ width: `${total > 0 ? (delivered / total) * 100 : 0}%` }}
      />
    </span>
  )
}
