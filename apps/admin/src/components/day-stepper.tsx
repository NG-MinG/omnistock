import { CalendarDays, ChevronLeft, ChevronRight } from 'lucide-react'
import { lazy, Suspense, useState } from 'react'
import { Tip } from '@/components/tip'
import { Button } from '@/components/ui/button'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { businessDay, formatDay, shiftDay, weekday } from '@/lib/format'

// Lịch chỉ tải khi mở lần đầu.
const DayCalendar = lazy(() => import('./day-calendar'))

type Props = {
  date: string
  onDate: (date: string) => void
  /** Xem trước được bao nhiêu ngày. Mặc định không đi quá hôm nay. */
  ahead?: number
}

/** Lùi, tiến từng ngày kinh doanh, hoặc mở lịch để nhảy xa. */
export function DayStepper({ date, onDate, ahead = 0 }: Props) {
  const [open, setOpen] = useState(false)
  const today = businessDay()
  const last = shiftDay(today, ahead)
  const pick = (day: string) => {
    setOpen(false)
    onDate(day)
  }
  return (
    <div className="flex items-center rounded-lg bg-secondary">
      <Tip label="Ngày trước">
        <Button
          variant="ghost"
          size="icon"
          aria-label="Ngày trước"
          onClick={() => onDate(shiftDay(date, -1))}
        >
          <ChevronLeft aria-hidden />
        </Button>
      </Tip>
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger render={<Button variant="ghost" className="px-2 tabular-nums" />}>
          <CalendarDays aria-hidden className="text-primary max-sm:hidden" />
          <span className="sr-only">Chọn ngày kinh doanh, đang xem </span>
          <span className="max-lg:hidden">{weekday(date)},</span>
          {formatDay(date)}
        </PopoverTrigger>
        <PopoverContent
          align="end"
          aria-label="Chọn ngày"
          className="w-auto gap-2 rounded-tile p-3"
        >
          <div className="flex gap-1.5">
            {[
              ['Hôm nay', today],
              ...(ahead
                ? [
                    ['Ngày mai', shiftDay(today, 1)],
                    ['Tuần sau', shiftDay(today, 7)],
                  ]
                : [
                    ['Hôm qua', shiftDay(today, -1)],
                    ['Tuần trước', shiftDay(today, -7)],
                  ]),
            ].map(([name = '', day = today]) => (
              <Button
                key={name}
                variant="secondary"
                className="flex-1 px-2.5 aria-pressed:bg-tint aria-pressed:text-tint-ink"
                aria-pressed={day === date}
                onClick={() => pick(day)}
              >
                {name}
              </Button>
            ))}
          </div>
          <Suspense fallback={<div className="h-80 w-74" />}>
            <DayCalendar date={date} last={last} onDate={pick} />
          </Suspense>
        </PopoverContent>
      </Popover>
      <Tip label="Ngày sau">
        <Button
          variant="ghost"
          size="icon"
          aria-label="Ngày sau"
          disabled={date >= last}
          onClick={() => onDate(shiftDay(date, 1))}
        >
          <ChevronRight aria-hidden />
        </Button>
      </Tip>
    </div>
  )
}
