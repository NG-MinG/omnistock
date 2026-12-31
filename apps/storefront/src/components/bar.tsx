import type { LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'

type Props = {
  icon: LucideIcon
  tone?: 'attention' | 'plain'
  /** Nội dung đổi đều đều, ví dụ số phút: không đọc lên mỗi lần đổi. */
  silent?: boolean
  children: ReactNode
}

/** Dải báo dưới đầu trang: một hình, một câu. Mọi dải báo của trang khách dùng thành phần này. */
export function Bar({ icon: Icon, tone = 'attention', silent, children }: Props) {
  const plain = tone === 'plain'
  return (
    <p
      {...(!silent && { role: 'status' })}
      className={`flex min-h-11 items-center justify-center gap-2.5 px-4 py-2 ${plain ? 'bg-tint' : 'bg-warn'}`}
    >
      <Icon
        aria-hidden
        className={`size-5 shrink-0 ${plain ? 'text-tint-ink' : 'text-warn-ink'}`}
      />
      <span className="min-w-0">{children}</span>
    </p>
  )
}
