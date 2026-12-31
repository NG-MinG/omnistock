import { Check, Copy } from 'lucide-react'
import { useState } from 'react'
import type { Issued } from '@/api/generated/api'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { formatDateTime } from '@/lib/format'

export function InvitationLink({ email, issued }: { email: string; issued: Issued }) {
  const link = `${location.origin}/accept-invitation#${encodeURIComponent(issued.code)}`
  const [copied, setCopied] = useState(false)
  return (
    <div className="flex flex-col gap-3">
      <p>
        Gửi liên kết này cho <strong>{email}</strong>. Chỉ người đăng nhập bằng đúng email đó mới
        dùng được, tới {formatDateTime(issued.expiresAt)}.
      </p>
      <div className="flex gap-2">
        <Input readOnly aria-label="Liên kết mời" value={link} onFocus={(e) => e.target.select()} />
        <Button
          variant="secondary"
          onClick={() =>
            navigator.clipboard.writeText(link).then(
              () => setCopied(true),
              () => setCopied(false), // trình duyệt chặn thì người dùng vẫn chọn và chép tay được
            )
          }
        >
          {copied ? <Check aria-hidden /> : <Copy aria-hidden />}
          <span aria-live="polite">{copied ? 'Đã chép' : 'Chép'}</span>
        </Button>
      </div>
      <p className="text-muted-foreground">
        Liên kết chỉ hiện một lần ở đây. Làm mất thì tạo lại; liên kết cũ tự hết hiệu lực.
      </p>
    </div>
  )
}
