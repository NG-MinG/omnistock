import { FieldError, FieldLegend, FieldSet } from '@/components/ui/field'
import { DAYS, dayName } from '@/lib/hours'

/** Chọn các thứ trong tuần, thấy cả bảy và chạm một lần. */
export function DayPicker(props: {
  legend?: string
  days: number[]
  onChange: (days: number[]) => void
  error?: string | undefined
}) {
  const { legend = 'Ngày trong tuần', days, onChange, error } = props
  return (
    <FieldSet className="min-w-0 gap-2">
      <FieldLegend variant="label">{legend}</FieldLegend>
      <div className="flex flex-wrap gap-1.5">
        {DAYS.map((day) => {
          const on = days.includes(day)
          return (
            <button
              key={day}
              type="button"
              aria-pressed={on}
              className="chip"
              onClick={() =>
                onChange(on ? days.filter((d) => d !== day) : [...days, day].sort((a, b) => a - b))
              }
            >
              {dayName(day)}
            </button>
          )
        })}
      </div>
      {error && <FieldError>{error}</FieldError>}
    </FieldSet>
  )
}
