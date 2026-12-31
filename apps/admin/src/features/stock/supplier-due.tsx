import { CalendarClock } from 'lucide-react'
import type { SupplierDue } from '@/api/generated/api'
import { StatusPill } from '@/components/status-pill'
import { formatDay, formatVnd } from '@/lib/format'

type HasDue = { due?: SupplierDue | null }

/** Quá hạn hoặc sắp tới hạn. */
export const isDue = ({ due }: HasDue) => !!due && (due.overdue > 0 || due.soon)

export const dueText = (due: SupplierDue) =>
  due.overdue > 0 ? `Quá hạn ${formatVnd(due.overdue)}` : `Hạn ${formatDay(due.on)}`

/** Còn xa hạn thì chỉ ghi ngày, không gắn nhãn. */
export function DueMark({ due }: HasDue) {
  if (!due) return null
  if (!isDue({ due })) return <span className="tabular-nums">{dueText(due)}</span>
  return (
    <StatusPill tone={due.overdue > 0 ? 'attention' : 'busy'} icon={CalendarClock}>
      {dueText(due)}
    </StatusPill>
  )
}
