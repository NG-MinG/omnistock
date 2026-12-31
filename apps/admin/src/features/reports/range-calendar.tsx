import { useState } from 'react'
import { vi } from 'react-day-picker/locale/vi'
import { Calendar } from '@/components/ui/calendar'
import { fromLocal, toLocal } from '@/lib/calendar-day'
import { shiftDay } from '@/lib/format'
import { LONGEST, type Period } from './period'

type Props = { period: Period; last: string; onPeriod: (period: Period) => void }

/** Bấm ngày đầu rồi ngày cuối. Bấm ngược thứ tự cũng được. */
export default function RangeCalendar({ period, last, onPeriod }: Props) {
  const [start, setStart] = useState<string>()
  const shown = start ? { from: start, to: start } : period
  const pick = (day: string) => {
    if (!start) return setStart(day)
    onPeriod(day < start ? { from: day, to: start } : { from: start, to: day })
  }
  const furthest = start && shiftDay(start, LONGEST - 1)
  const end = furthest && furthest < last ? furthest : last
  return (
    <>
      <Calendar
        mode="range"
        locale={vi}
        className="p-0 [--cell-size:--spacing(10)]"
        selected={{ from: toLocal(shown.from), to: toLocal(shown.to) }}
        defaultMonth={toLocal(period.to)}
        today={toLocal(last)}
        endMonth={toLocal(last)}
        disabled={[
          { after: toLocal(end) },
          ...(start ? [{ before: toLocal(shiftDay(start, 1 - LONGEST)) }] : []),
        ]}
        onSelect={(_, day) => pick(fromLocal(day))}
      />
      <p aria-live="polite" className="text-center text-muted-foreground text-xs">
        {start ? 'Bấm ngày cuối' : 'Bấm ngày đầu, rồi ngày cuối'}
      </p>
    </>
  )
}
