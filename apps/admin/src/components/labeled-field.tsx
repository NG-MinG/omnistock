import { type ReactNode, useId } from 'react'
import { Field, FieldDescription, FieldError, FieldLabel } from '@/components/ui/field'

type Control = {
  id: string
  'aria-invalid': boolean
  'aria-describedby': string | undefined
  'aria-required': boolean | undefined
}

/** Nối nhãn, ô nhập, chú thích và lỗi để trình đọc màn hình đọc được cả bốn. */
export function LabeledField(props: {
  label: string
  hint?: string | undefined
  error?: string | undefined
  /** Phải nhập mới lưu được. Dấu * vẽ bằng CSS nên không lẫn vào tên của ô. */
  required?: boolean
  children: (control: Control) => ReactNode
}) {
  const id = useId()
  const describedBy = [props.error && `${id}-error`, props.hint && `${id}-hint`].filter(Boolean)
  return (
    <Field data-invalid={!!props.error}>
      <FieldLabel
        htmlFor={id}
        className={props.required ? "gap-1 after:text-destructive after:content-['*']" : ''}
      >
        {props.label}
      </FieldLabel>
      {props.children({
        id,
        'aria-invalid': !!props.error,
        'aria-required': props.required || undefined,
        'aria-describedby': describedBy.join(' ') || undefined,
      })}
      {props.hint && <FieldDescription id={`${id}-hint`}>{props.hint}</FieldDescription>}
      {props.error && <FieldError id={`${id}-error`}>{props.error}</FieldError>}
    </Field>
  )
}
