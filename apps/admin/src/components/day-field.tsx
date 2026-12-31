import { CalendarDays } from 'lucide-react'
import { type ComponentProps, lazy, Suspense, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { businessDay, formatDay } from '@/lib/format'

const DayCalendar = lazy(() => import('./day-calendar'))

type Props = Pick<ComponentProps<typeof Button>, 'id' | 'aria-describedby'> & {
  label: string
  /** Trống thì hiện `empty`. */
  value: string
  empty?: string
  first?: string
  last?: string
  onChange: (day: string) => void
}

/** Ô chọn một ngày trong phiếu, bấm là mở lịch. */
export function DayField({
  label,
  value,
  empty = 'Chọn ngày',
  first,
  last,
  onChange,
  id,
  ...rest
}: Props) {
  const [open, setOpen] = useState(false)
  const shown = value ? formatDay(value) : empty
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        render={
          <Button
            variant="outline"
            className="w-full justify-between px-3 font-normal tabular-nums"
            {...(id && { id })}
            aria-label={`${label}: ${shown}`}
            aria-describedby={rest['aria-describedby']}
          />
        }
      >
        {value ? shown : <span className="text-muted-foreground">{shown}</span>}
        <CalendarDays aria-hidden className="text-muted-foreground" />
      </PopoverTrigger>
      <PopoverContent align="start" aria-label={label} className="w-auto rounded-tile p-3">
        <Suspense fallback={<div className="h-80 w-74" />}>
          <DayCalendar
            date={value || first || businessDay()}
            {...(first && { first })}
            {...(last && { last })}
            onDate={(day) => {
              setOpen(false)
              onChange(day)
            }}
          />
        </Suspense>
      </PopoverContent>
    </Popover>
  )
}
