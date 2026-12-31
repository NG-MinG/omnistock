import type { LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'

const TONES = {
  plain: 'bg-secondary text-secondary-foreground',
  busy: 'bg-tint text-tint-ink',
  attention: 'bg-warn text-warn-ink',
  gone: 'bg-gone text-gone-ink',
  urgent: 'bg-primary text-primary-foreground',
}

export type Tone = keyof typeof TONES

type Props = { tone: Tone; icon?: LucideIcon; children: ReactNode }

/** Trạng thái luôn có chữ; màu và biểu tượng chỉ giúp tìm nhanh hơn. */
export function StatusPill({ tone, icon: Icon, children }: Props) {
  return (
    <span
      className={`inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-paper px-2 py-0.5 text-xs ${TONES[tone]}`}
    >
      {Icon && <Icon aria-hidden className="size-3.5" />}
      {children}
    </span>
  )
}

type CountProps = { tone: Tone; icon: LucideIcon; count?: number; label: string }

/** Biểu tượng kèm số, cho ô nhỏ lặp nhiều lần. Chỉ dùng khi cùng biểu tượng đó có chữ ở chỗ khác trên màn. */
export function CountPill({ tone, icon: Icon, count, label }: CountProps) {
  return (
    <span
      title={label}
      className={`inline-flex h-7 min-w-7 shrink-0 items-center justify-center gap-1 rounded-paper px-1.5 font-medium text-sm tabular-nums ${TONES[tone]}`}
    >
      <Icon aria-hidden className="size-4" />
      {count !== undefined && <span aria-hidden>{count}</span>}
      <span className="sr-only">{label}</span>
    </span>
  )
}
