import { useId } from 'react'
import { Checkbox } from '@/components/ui/checkbox'
import { Field, FieldError, FieldLabel, FieldLegend, FieldSet } from '@/components/ui/field'

type Props = {
  legend: string
  /** Tiêu đề của phần đã nói rồi thì chỉ để cho trình đọc màn hình. */
  legendHidden?: boolean
  /** Nằm trong ngăn hẹp: một cột. */
  narrow?: boolean
  options: { value: string; label: string }[]
  values: string[]
  onChange: (values: string[]) => void
  error?: string | undefined
}

/** Chọn nhiều trong ít lựa chọn: mỗi lựa chọn là một ô bấm được cả ô. */
export function CheckGrid(props: Props) {
  const { legend, legendHidden, narrow, options, values, onChange, error } = props
  const id = useId()
  return (
    <FieldSet className="min-w-0 gap-2">
      <FieldLegend variant="label" className={legendHidden ? 'sr-only' : 'mb-2'}>
        {legend}
      </FieldLegend>
      <div className={`grid grid-cols-1 gap-2 ${narrow ? '' : 'sm:grid-cols-2'}`}>
        {options.map((o) => (
          <FieldLabel
            key={o.value}
            htmlFor={`${id}${o.value}`}
            className="cursor-pointer border-line-strong bg-card has-data-checked:border-primary has-data-checked:bg-accent"
          >
            <Field
              orientation="horizontal"
              className="h-full min-h-10 px-3! py-2! pointer-coarse:min-h-11"
            >
              <Checkbox
                id={`${id}${o.value}`}
                checked={values.includes(o.value)}
                onCheckedChange={(on) =>
                  onChange(on ? [...values, o.value] : values.filter((v) => v !== o.value))
                }
              />
              <span className="min-w-0 break-words">{o.label}</span>
            </Field>
          </FieldLabel>
        ))}
      </div>
      {error && <FieldError>{error}</FieldError>}
    </FieldSet>
  )
}
