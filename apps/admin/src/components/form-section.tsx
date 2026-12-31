import { type ReactNode, useId } from 'react'
import { FieldGroup } from '@/components/ui/field'

type Props = {
  title?: string
  /** Nút hoặc con số nhỏ ở góc phải tiêu đề. */
  action?: ReactNode
  children: ReactNode
}

/** Một phần của phiếu. Mỗi phần là một khối trắng trên nền xám nhạt của phiếu. */
export function FormSection({ title, action, children }: Props) {
  const id = useId()
  return (
    <section
      {...(title && { 'aria-labelledby': id })}
      className="grid grid-cols-1 gap-4 rounded-tile bg-card p-4 lift-1 sm:p-5"
    >
      {title && (
        <div className="flex min-h-6 items-center justify-between gap-3">
          <h3 id={id} className="display text-sm">
            {title}
          </h3>
          {action}
        </div>
      )}
      <FieldGroup>{children}</FieldGroup>
    </section>
  )
}
