import { useId } from 'react'
import { Field, FieldContent, FieldDescription, FieldLabel } from '@/components/ui/field'
import { Switch } from '@/components/ui/switch'

/** Công tắc: chữ bên trái, nút bên phải, bấm vào chữ cũng được. */
export function ActiveField(props: {
  label: string
  hint: string
  checked: boolean
  onChange: (on: boolean) => void
}) {
  const id = useId()
  return (
    <Field orientation="horizontal" className="gap-4">
      <FieldContent>
        <FieldLabel htmlFor={id}>{props.label}</FieldLabel>
        <FieldDescription id={`${id}-hint`}>{props.hint}</FieldDescription>
      </FieldContent>
      <Switch
        id={id}
        aria-describedby={`${id}-hint`}
        checked={props.checked}
        onCheckedChange={props.onChange}
      />
    </Field>
  )
}
