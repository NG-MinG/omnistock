import { CircleCheck, type LucideIcon, TriangleAlert } from 'lucide-react'
import type { ReactNode } from 'react'

type Props = {
  tone?: 'attention' | 'good'
  icon?: LucideIcon
  role?: 'status' | 'alert'
  /** Một nút hay đường dẫn để xử lý, luôn ở cuối dải. Đường dẫn dùng `NOTICE_LINK`. */
  action?: ReactNode
  /** Dải của khung trang, nằm ngoài tấm trắng. */
  frame?: boolean
  className?: string
  children: ReactNode
}

/** Dải báo một dòng ở đầu nội dung: hình, câu, việc làm được. Mọi dải báo đều dùng thành phần này. */
export function Notice(props: Props) {
  const { tone = 'attention', role, action, frame, className = '' } = props
  const good = tone === 'good'
  const Icon = props.icon ?? (good ? CircleCheck : TriangleAlert)
  return (
    <div
      role={role}
      className={`flex min-h-12 items-center gap-3 py-1.5 text-sm print:hidden ${frame ? 'px-4' : 'bleed pad rise border-b'} ${good ? 'bg-tint' : 'bg-warn'} ${className}`}
    >
      <Icon aria-hidden className={`size-5 shrink-0 ${good ? 'text-tint-ink' : 'text-warn-ink'}`} />
      <p className="min-w-0 flex-1 break-words">{props.children}</p>
      {action}
    </div>
  )
}

export const NOTICE_LINK =
  '-mr-2 inline-flex min-h-9 shrink-0 items-center whitespace-nowrap rounded-lg px-2 font-medium underline underline-offset-4 outline-none focus-visible:ring-3 focus-visible:ring-ring pointer-coarse:min-h-11'
