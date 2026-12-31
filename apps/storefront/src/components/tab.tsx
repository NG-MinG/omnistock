import type { LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'

type TabProps = {
  current: boolean
  icon: LucideIcon
  onClick: () => void
  children: ReactNode
}

/** Điện thoại: nửa thanh dưới. Màn rộng: nút trên đầu trang. */
export function Tab({ current, icon: Icon, onClick, children }: TabProps) {
  return (
    <button
      type="button"
      aria-current={current ? 'page' : undefined}
      onClick={onClick}
      className="flex min-h-15 flex-1 flex-col items-center justify-center gap-0.5 whitespace-nowrap font-normal text-muted-foreground text-sm transition-colors duration-200 aria-[current]:font-medium aria-[current]:text-primary lg:min-h-11 lg:flex-row lg:gap-2 lg:rounded-lg lg:px-4 lg:text-base lg:aria-[current]:bg-tint"
    >
      <Icon aria-hidden className="size-5.5 lg:size-5" />
      <span>{children}</span>
    </button>
  )
}
