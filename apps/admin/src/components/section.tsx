import type { ReactNode } from 'react'

type Props = {
  title: string
  id?: string
  count?: number
  action?: ReactNode
  children: ReactNode
}

/** Một phần trong tấm làm việc. Phần sau ngăn với phần trước bằng đường kẻ, không bằng thẻ. */
export function Section({ title, id, count, action, children }: Props) {
  return (
    <section
      id={id}
      aria-label={title}
      className="bleed pad scroll-mt-4 border-b py-3 md:py-5 last:border-b-0"
    >
      <div className="flex min-h-12 flex-wrap items-center justify-between gap-x-3 gap-y-2 pb-2">
        <h2 className="display min-w-0 break-words text-sm">
          {title}
          {count !== undefined && (
            <span className="pl-2 font-normal text-muted-foreground text-sm tabular-nums">
              {count}
            </span>
          )}
        </h2>
        {action}
      </div>
      {children}
    </section>
  )
}
