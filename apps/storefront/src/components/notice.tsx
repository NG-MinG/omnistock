import type { LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'

type Props = { icon: LucideIcon; title: string; children: ReactNode; action?: ReactNode }

/** Trang chỉ có một câu báo, có thể kèm một nút. */
export function Notice({ icon: Icon, title, children, action }: Props) {
  return (
    <main className="mx-auto grid min-h-dvh max-w-md content-center justify-items-center gap-3 p-6 text-center">
      <span className="mb-2 grid size-20 place-items-center rounded-float bg-tint text-primary">
        <Icon aria-hidden className="size-9" strokeWidth={1.5} />
      </span>
      <h1 className="display text-2xl">{title}</h1>
      <p className="max-w-80 pb-2 text-muted-foreground">{children}</p>
      {action}
    </main>
  )
}
