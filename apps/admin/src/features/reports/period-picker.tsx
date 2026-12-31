import { CalendarRange } from 'lucide-react'
import { lazy, Suspense, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { businessDay } from '@/lib/format'
import { type Period, periodText, presets } from './period'

const RangeCalendar = lazy(() => import('./range-calendar'))

type Props = {
  /** Ngày cuối chọn được, khi không theo ngày kinh doanh. */
  today?: string
  period: Period
  onPeriod: (period: Period) => void
}

export function PeriodPicker({ period, onPeriod, today = businessDay() }: Props) {
  const [open, setOpen] = useState(false)
  const ready = presets(today)
  // Đầu tuần, đầu tháng có khoảng trùng nhau; tên đứng trước được dùng.
  const current = ready.find((p) => p.from === period.from && p.to === period.to)
  const pick = (next: Period) => {
    setOpen(false)
    onPeriod({ from: next.from, to: next.to })
  }
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger render={<Button variant="secondary" className="px-3 tabular-nums" />}>
        <CalendarRange aria-hidden className="text-primary max-sm:hidden" />
        <span className="sr-only">Chọn khoảng ngày, đang xem </span>
        {current && <span className="max-sm:hidden">{current.label},</span>}
        {periodText(period, today)}
      </PopoverTrigger>
      <PopoverContent
        align="end"
        aria-label="Chọn khoảng ngày"
        className="w-auto gap-3 rounded-tile p-3"
      >
        <div className="grid w-full max-w-74 grid-cols-2 gap-1.5">
          {ready.map((p) => (
            <Button
              key={p.label}
              variant="secondary"
              className="px-2.5 first:col-span-2 aria-pressed:bg-tint aria-pressed:text-tint-ink"
              aria-pressed={p === current}
              onClick={() => pick(p)}
            >
              {p.label}
            </Button>
          ))}
        </div>
        <Suspense fallback={<div className="h-85 w-74" />}>
          <RangeCalendar period={period} last={today} onPeriod={pick} />
        </Suspense>
      </PopoverContent>
    </Popover>
  )
}
