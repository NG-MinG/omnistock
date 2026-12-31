import type { LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'

type Props = {
  icon: LucideIcon
  /** Điều biểu tượng muốn nói, cho trình đọc màn hình và khi rê chuột. */
  label: string
  children: ReactNode
}

/** Một dữ kiện ngắn: biểu tượng thay cho chữ dẫn ("lúc", "bởi", "bàn"). */
export function Meta({ icon: Icon, label, children }: Props) {
  return (
    <span title={label} className="inline-flex min-w-0 items-center gap-1 break-words">
      <Icon aria-hidden className="size-3.5 shrink-0 text-muted-foreground" />
      <span className="sr-only">{label} </span>
      <span className="min-w-0 tabular-nums">{children}</span>
    </span>
  )
}
