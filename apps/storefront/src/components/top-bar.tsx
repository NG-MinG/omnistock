import type { ReactNode } from 'react'
import { Photo } from './photo'

type Props = {
  tenantId: string
  logoId: string | null | undefined
  title: string
  about: string
  tabs: ReactNode
  action?: ReactNode
}

/** Đầu trang khách: đang ở đâu, hai mục, một nút. Trên điện thoại hai mục nằm ở đáy. */
export function TopBar({ tenantId, logoId, title, about, tabs, action }: Props) {
  return (
    <header className="border-b bg-card">
      <div className="mx-auto flex h-16 max-w-6xl items-center gap-3 px-4">
        <Photo
          tenantId={tenantId}
          photoId={logoId}
          size="small"
          className="size-11 shrink-0 rounded-lg border"
          whole
        />
        <div className="min-w-0 flex-1">
          <h1 className="display truncate text-lg">{title}</h1>
          <p className="truncate text-muted-foreground text-sm">{about}</p>
        </div>
        <nav
          aria-label="Xem"
          className="z-30 flex bg-card max-lg:fixed max-lg:inset-x-0 max-lg:bottom-0 max-lg:border-t max-lg:pb-[env(safe-area-inset-bottom)] lg:gap-1"
        >
          {tabs}
        </nav>
        {action}
      </div>
    </header>
  )
}
