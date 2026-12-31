import { vi } from 'react-day-picker/locale/vi'
import { Calendar } from '@/components/ui/calendar'
import { fromLocal, toLocal } from '@/lib/calendar-day'
import { businessDay } from '@/lib/format'

type Props = {
  date: string
  /** Không chọn được ngày ngoài khoảng này. */
  first?: string
  last?: string
  onDate: (date: string) => void
}

export default function DayCalendar({ date, first, last, onDate }: Props) {
  return (
    <Calendar
      mode="single"
      required
      locale={vi}
      className="p-0 [--cell-size:--spacing(10)]"
      selected={toLocal(date)}
      defaultMonth={toLocal(date)}
      today={toLocal(businessDay())}
      {...(first && { startMonth: toLocal(first) })}
      {...(last && { endMonth: toLocal(last) })}
      disabled={[
        ...(first ? [{ before: toLocal(first) }] : []),
        ...(last ? [{ after: toLocal(last) }] : []),
      ]}
      onSelect={(day) => onDate(fromLocal(day))}
    />
  )
}
