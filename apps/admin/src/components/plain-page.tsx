import type { ReactNode } from 'react'
import { AccountMenu } from '@/session/account-menu'

type Props = {
  title: string
  /** Trang danh sách: rộng, nội dung tự lo nền. Mặc định là một hộp ở giữa. */
  wide?: boolean
  action?: ReactNode
  children: ReactNode
}

/** Trang chưa thuộc cửa hàng nào: nhận lời mời, vận hành. */
export function PlainPage({ title, wide = false, action, children }: Props) {
  return (
    <div className="min-h-dvh pb-16">
      <PlainBar />
      {wide ? (
        <main className="mx-auto max-w-6xl px-4 pt-6 md:px-6 md:pt-10">
          <div className="flex min-h-11 items-center justify-between gap-3 pb-4">
            <h1 className="display text-2xl">{title}</h1>
            {action}
          </div>
          {children}
        </main>
      ) : (
        <main className="mx-auto max-w-lg px-4 pt-6 sm:pt-14">
          <div className="sheet rise p-5 sm:p-8">
            <h1 className="display pb-4 text-[1.75rem]">{title}</h1>
            {children}
          </div>
        </main>
      )}
    </div>
  )
}

export const PlainBar = () => (
  <header className="sticky top-0 z-40 flex h-15 items-center justify-between gap-3 border-b bg-card px-4 md:px-6">
    <a href="/" className="display rounded-paper text-primary text-lg">
      Omnistock
    </a>
    <AccountMenu />
  </header>
)
