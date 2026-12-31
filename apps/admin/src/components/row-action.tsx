import type { LucideIcon } from 'lucide-react'

/** Hình một cái nút ở cuối hàng bấm được cả hàng: cho thấy bấm vào thì làm gì. */
export function RowAction({ icon: Icon, children }: { icon: LucideIcon; children: string }) {
  return (
    <span
      aria-hidden
      className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg px-3 font-normal text-muted-foreground transition-colors group-hover:bg-tint group-hover:text-tint-ink max-sm:w-9 max-sm:justify-center max-sm:px-0"
    >
      <Icon className="size-4" />
      <span className="max-sm:hidden">{children}</span>
    </span>
  )
}
