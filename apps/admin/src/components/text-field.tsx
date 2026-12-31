import type { ComponentProps } from 'react'
import type { FieldValues, Path, UseFormReturn } from 'react-hook-form'
import { LabeledField } from '@/components/labeled-field'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'

type Props<T extends FieldValues> = Pick<
  ComponentProps<typeof Input>,
  'placeholder' | 'type' | 'inputMode' | 'maxLength'
> & {
  form: UseFormReturn<T>
  name: Path<T>
  label: string
  hint?: string
  required?: boolean
  /** Số dòng; có thì là ô nhiều dòng. */
  rows?: number
}

/** Một ô chữ của phiếu, đã nối nhãn, chú thích và lỗi. */
export function TextField<T extends FieldValues>(props: Props<T>) {
  const { form, name, label, hint, required, rows, ...input } = props
  const error = form.getFieldState(name, form.formState).error?.message
  return (
    <LabeledField label={label} hint={hint} error={error} required={required ?? false}>
      {(control) =>
        rows ? (
          <Textarea
            {...control}
            rows={rows}
            placeholder={input.placeholder}
            maxLength={input.maxLength}
            {...form.register(name)}
          />
        ) : (
          <Input {...input} {...control} autoComplete="off" {...form.register(name)} />
        )
      }
    </LabeledField>
  )
}
