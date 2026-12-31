import { useRef, useState } from 'react'
import { z } from 'zod'
import type { Issued } from '@/api/generated/api'
import { ActionDialog } from '@/components/action-dialog'
import { LabeledField } from '@/components/labeled-field'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { InvitationLink } from './invitation-link'

type Sent = { email: string; issued: Issued }

export function InvitationDialog({ onClose, ...sent }: Sent & { onClose: () => void }) {
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Đã tạo lời mời</DialogTitle>
        </DialogHeader>
        <InvitationLink {...sent} />
        <Button onClick={onClose}>Xong</Button>
      </DialogContent>
    </Dialog>
  )
}

type Props = {
  name: string
  invite: (ownerEmail: string) => Promise<Issued>
  onClose: () => void
}

/** Lời mời làm chủ hết hạn, thất lạc hoặc gõ sai email. */
export function OwnerInvitation({ name, invite, onClose }: Props) {
  const [email, setEmail] = useState('')
  const [sent, setSent] = useState<Sent | null>(null)
  // Ghi xong thì hộp tự đóng; lúc đó còn phải hiện liên kết.
  const issued = useRef(false)
  if (sent) return <InvitationDialog {...sent} onClose={onClose} />
  return (
    <ActionDialog
      title={`Tạo lại lời mời làm chủ ${name}`}
      description="Mọi lời mời làm chủ trước đó hết hiệu lực ngay."
      submitLabel="Tạo lời mời"
      onClose={() => !issued.current && onClose()}
      onSubmit={async () => {
        if (!z.email().safeParse(email).success) return 'Email chưa đúng'
        setSent({ email, issued: await invite(email) })
        issued.current = true
        return undefined
      }}
    >
      <LabeledField label="Email chủ cửa hàng" required>
        {(c) => (
          <Input
            placeholder="chuquan@gmail.com"
            {...c}
            type="email"
            autoComplete="off"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        )}
      </LabeledField>
    </ActionDialog>
  )
}
