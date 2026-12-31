import type { ReactNode } from 'react'
import type { Group } from '@/components/data-table'

type Props<T extends { id: string }> = {
  label: string
  /** Nhóm trống vẫn giữ cột, để cột không đổi chỗ khi việc chạy qua. */
  groups: Group<T>[]
  card: (row: T) => ReactNode
}

/** Các nhóm đứng cạnh nhau, mỗi việc một thẻ. Chỉ dùng khi màn hình rộng; hẹp thì dùng `DataTable`. */
export function Board<T extends { id: string }>({ label, groups, card }: Props<T>) {
  return (
    <section
      aria-label={label}
      className="fill bleed pad grid flex-1 auto-cols-[minmax(13.5rem,1fr)] grid-flow-col gap-3 overflow-x-auto bg-muted py-4"
    >
      {groups.map(({ key, title, icon: Icon, rows }) => (
        <section key={key} aria-label={title} className="flex min-w-0 flex-col gap-2.5">
          <h2 className="flex items-center gap-2 px-1 font-medium">
            {Icon && <Icon aria-hidden className="size-4.5 text-muted-foreground" />}
            {title}
            <span className="rounded-full bg-card px-2 font-normal text-muted-foreground text-xs tabular-nums">
              {rows.length}
            </span>
          </h2>
          {rows.length === 0 ? (
            <p className="rounded-lg border border-line-strong border-dashed py-6 text-center text-muted-foreground text-xs">
              Trống
            </p>
          ) : (
            <ul className="rise-list flex flex-col gap-2.5">
              {rows.map((row) => (
                <li
                  key={row.id}
                  className="group relative rounded-lg border bg-card p-3 transition-colors hover:border-primary/50"
                >
                  {card(row)}
                </li>
              ))}
            </ul>
          )}
        </section>
      ))}
    </section>
  )
}
