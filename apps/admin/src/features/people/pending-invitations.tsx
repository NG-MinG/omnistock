import { useQueryClient } from '@tanstack/react-query'
import { CalendarClock, IdCard, Link2, Mail, Store, UserRound, UserX } from 'lucide-react'
import { useState } from 'react'
import {
  type Issued,
  type PendingInvitation,
  putInvitationRevocation,
  renewInvitation,
  type StoreView,
} from '@/api/generated/api'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { ROW_LINK } from '@/components/data-table'
import { Facts } from '@/components/facts'
import { PersonIcon } from '@/components/person'
import { Problem } from '@/components/problem'
import { Section } from '@/components/section'
import { StatusPill } from '@/components/status-pill'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { errorText } from '@/lib/form'
import { formatDateTime } from '@/lib/format'
import { say } from '@/lib/wording'
import { InvitationDialog } from './owner-invitation'

type Props = {
  invitations: PendingInvitation[]
  stores: StoreView[]
  roleOf: (invitation: PendingInvitation) => string
}

/** Lời mời đã gửi mà chưa ai nhận (docs/specs/TEN-14). */
export function PendingInvitations({ invitations, stores, roleOf }: Props) {
  const [open, setOpen] = useState<PendingInvitation | null>(null)
  return (
    <Section title="Đang chờ nhận" count={invitations.length}>
      <ul className="rows">
        {invitations.map((i) => (
          <li key={i.id} className="pad group relative flex items-center gap-3 py-2.5">
            <PersonIcon name={i.name ?? i.email} size="lg" quiet />
            <span className="min-w-0 flex-1">
              <button type="button" className={ROW_LINK} onClick={() => setOpen(i)}>
                {i.name ?? i.email}
              </button>
              <span className="block truncate text-muted-foreground text-xs">
                {[roleOf(i), i.name && i.email].filter(Boolean).join(', ')}
              </span>
            </span>
            <StatusPill tone={i.expired ? 'attention' : 'plain'}>{timeLeft(i)}</StatusPill>
          </li>
        ))}
      </ul>
      {open && (
        <InvitationSheet
          invitation={open}
          role={roleOf(open)}
          stores={stores}
          onClose={() => setOpen(null)}
        />
      )}
    </Section>
  )
}

export function timeLeft(i: Pick<PendingInvitation, 'expired' | 'expiresAt'>, now = Date.now()) {
  const hours = Math.ceil((Date.parse(i.expiresAt) - now) / 3_600_000)
  if (i.expired || hours <= 0) return 'Hết hạn'
  return hours < 24 ? `Còn ${hours} giờ` : `Còn ${Math.floor(hours / 24)} ngày`
}

function InvitationSheet(props: {
  invitation: PendingInvitation
  role: string
  stores: StoreView[]
  onClose: () => void
}) {
  const { invitation: i, onClose } = props
  const queries = useQueryClient()
  const [busy, setBusy] = useState(false)
  const [asking, setAsking] = useState(false)
  const [problem, setProblem] = useState<string>()
  const [issued, setIssued] = useState<Issued>()
  const places =
    i.role === 'OWNER'
      ? say('Mọi cửa hàng')
      : props.stores
          .filter((s) => i.storeIds.includes(s.id))
          .map((s) => s.name)
          .join(', ')

  async function run(work: () => Promise<void>) {
    setBusy(true)
    setProblem(undefined)
    try {
      await work()
    } catch (error) {
      setProblem(errorText(error))
      setAsking(false)
    } finally {
      setBusy(false)
      // Bị từ chối thường do người đó vừa nhận, hoặc người khác vừa tạo lại.
      void queries.invalidateQueries()
    }
  }

  if (issued) return <InvitationDialog email={i.email} issued={issued} onClose={onClose} />
  if (asking)
    return (
      <ConfirmDialog
        title={`Hủy lời mời ${i.email}?`}
        detail="Liên kết đã gửi không dùng được nữa."
        stay="Giữ lại"
        go="Hủy lời mời"
        busy={busy}
        onStay={() => setAsking(false)}
        onGo={() =>
          void run(async () => {
            await putInvitationRevocation(i.id)
            onClose()
          })
        }
      />
    )
  return (
    <Dialog open onOpenChange={(open) => !open && !busy && onClose()}>
      <DialogContent className="max-h-[calc(100dvh-2rem)] grid-cols-1 overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="break-words pr-8 leading-snug">{i.name ?? 'Lời mời'}</DialogTitle>
        </DialogHeader>
        <Facts
          facts={[
            { icon: Mail, label: 'Email', value: i.email },
            { icon: IdCard, label: 'Vai trò', value: props.role },
            { icon: Store, label: say('Cửa hàng'), value: places },
            { icon: UserRound, label: 'Người mời', value: i.invitedBy ?? say('Ngoài quán') },
            {
              icon: CalendarClock,
              label: i.expired ? 'Đã hết hạn lúc' : 'Dùng được tới',
              value: formatDateTime(i.expiresAt),
            },
          ]}
        />
        {problem && <Problem>{problem}</Problem>}
        <p className="text-muted-foreground text-sm">Tạo lại thì liên kết cũ hết hiệu lực ngay.</p>
        <div className="flex flex-wrap justify-end gap-2 max-sm:*:flex-1">
          <Button variant="secondary" disabled={busy} onClick={() => setAsking(true)}>
            <UserX aria-hidden />
            Hủy lời mời
          </Button>
          <Button
            disabled={busy}
            aria-busy={busy}
            onClick={() => void run(async () => setIssued(await renewInvitation(i.id)))}
          >
            <Link2 aria-hidden />
            Tạo lại liên kết
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
