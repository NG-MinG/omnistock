import { OctagonX, TriangleAlert } from 'lucide-react'
import type { ReactNode } from 'react'

type Props = { tone?: 'error' | 'attention'; className?: string; children: ReactNode }

/** Lỗi hay điều phải biết, nằm ngay trong phiếu hoặc cạnh nút vừa bấm. Đầu trang thì dùng `Notice`. */
export function Problem({ tone = 'error', className = '', children }: Props) {
  const Icon = tone === 'error' ? OctagonX : TriangleAlert
  const ink = tone === 'error' ? 'text-destructive' : 'text-warn-ink'
  return (
    <div
      role="alert"
      className={`flex items-start gap-2.5 rounded-lg px-3 py-2.5 text-left text-sm ${tone === 'error' ? 'bg-gone' : 'bg-warn'} ${className}`}
    >
      <Icon aria-hidden className={`mt-0.5 size-4.5 shrink-0 ${ink}`} />
      <div className="min-w-0 flex-1 break-words">{children}</div>
    </div>
  )
}
