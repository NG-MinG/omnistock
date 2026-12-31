import type { LucideIcon } from 'lucide-react'

/** Biểu tượng trong ô nền nhạt, để nhận ra loại việc trước khi đọc chữ. */
export function IconTile({ icon: Icon, quiet }: { icon: LucideIcon; quiet?: boolean }) {
  return (
    <span
      aria-hidden
      className={`grid size-10 shrink-0 place-items-center rounded-lg ${quiet ? 'bg-secondary text-muted-foreground' : 'bg-secondary text-secondary-foreground'}`}
    >
      <Icon className="size-5" />
    </span>
  )
}
