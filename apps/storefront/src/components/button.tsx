import type { ComponentProps } from 'react'

const LOOKS = {
  primary: 'bg-primary text-primary-foreground',
  soft: 'bg-tint text-tint-ink',
}

type Props = ComponentProps<'button'> & { look?: keyof typeof LOOKS }

export function Button({ look = 'primary', className = '', ...props }: Props) {
  return (
    <button
      type="button"
      className={`inline-flex min-h-12 items-center justify-center gap-2 rounded-full px-5 font-medium disabled:bg-secondary disabled:text-muted-foreground ${LOOKS[look]} ${className}`}
      {...props}
    />
  )
}
