import { useState } from 'react'
import {
  type PartnerCommissions,
  type PlatformTenant,
  putCommissionRate,
  putPartnerPayout,
  useGetPartnerCommissions,
} from '@/api/generated/api'
import { ActionDialog } from '@/components/action-dialog'
import { LabeledField } from '@/components/labeled-field'
import { LoadError } from '@/components/page-states'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { UnitInput } from '@/components/unit-input'
import { formatVnd } from '@/lib/format'

type Props = { partner: PlatformTenant; onClose: () => void }

/** Người vận hành đặt mức, hoặc ghi lần đã trả hoa hồng cho đại lý (docs/specs/PAR-3). */
export function CommissionDialog({ what, ...props }: Props & { what: 'rate' | 'payout' }) {
  const found = useGetPartnerCommissions(props.partner.id, { query: { refetchOnMount: 'always' } })
  // Chờ số mới nhất: số này là số tiền sẽ chuyển.
  if (found.isPending || (found.isFetching && !found.isFetchedAfterMount)) return null
  if (!found.data) {
    return (
      <Note title={`Hoa hồng của ${props.partner.name}`} onClose={props.onClose}>
        <LoadError error={found.error} retry={() => void found.refetch()} />
      </Note>
    )
  }
  return what === 'rate' ? (
    <Rate {...props} percent={found.data.percent} />
  ) : (
    <Payout {...props} due={found.data} />
  )
}

function Rate({ partner, percent, onClose }: Props & { percent: number }) {
  const [text, setText] = useState(String(percent))
  return (
    <ActionDialog
      title={`Mức hoa hồng của ${partner.name}`}
      description="Chỉ áp cho lần cửa hàng đóng tiền sau lúc này. Khoản đã ghi giữ mức cũ."
      submitLabel="Lưu mức"
      onClose={onClose}
      onSubmit={async () => {
        if (!/^\d+$/.test(text) || Number(text) > 50) return 'Nhập số từ 0 tới 50'
        await putCommissionRate(partner.id, { percent: Number(text) })
        return undefined
      }}
    >
      <LabeledField label="Phần trăm tiền cửa hàng đóng" required>
        {(c) => (
          <UnitInput
            {...c}
            unit="%"
            max={50}
            maxLength={2}
            value={text}
            onChange={(e) => setText(e.target.value.replace(/\D/g, ''))}
          />
        )}
      </LabeledField>
    </ActionDialog>
  )
}

function Payout({ partner, due, onClose }: Props & { due: PartnerCommissions }) {
  const [id] = useState(() => crypto.randomUUID())
  const [reference, setReference] = useState('')
  // Giữ số lúc mở hộp: đó là số đã chuyển. Máy chủ từ chối nếu số phải trả đã khác.
  const [amount] = useState(due.payable)
  if (amount === 0) {
    return (
      <Note title={`Trả hoa hồng cho ${partner.name}`} onClose={onClose}>
        <p>Chưa có khoản nào tới hạn trả.</p>
        <Sums due={due} />
      </Note>
    )
  }
  return (
    <ActionDialog
      title={`Trả ${formatVnd(amount)}`}
      description={`Chuyển khoản cho ${partner.name} trước, rồi mới ghi ở đây. Ghi rồi thì không hủy được.`}
      submitLabel={`Ghi đã trả ${formatVnd(amount)}`}
      onClose={onClose}
      onSubmit={async () => {
        if (!reference.trim()) return 'Nhập mã giao dịch'
        await putPartnerPayout(partner.id, id, { amount, reference })
        return undefined
      }}
    >
      <Sums due={due} />
      <LabeledField label="Mã giao dịch" required hint="Đại lý thấy mã này để đối chiếu.">
        {(c) => (
          <Input
            placeholder="Ví dụ: FT26358123456"
            {...c}
            autoComplete="off"
            maxLength={200}
            value={reference}
            onChange={(e) => setReference(e.target.value)}
          />
        )}
      </LabeledField>
    </ActionDialog>
  )
}

const Sums = ({ due }: { due: PartnerCommissions }) => (
  <dl className="grid grid-cols-[1fr_auto] gap-x-4 gap-y-1 tabular-nums">
    {(
      [
        ['Chưa tới hạn', due.waiting],
        ['Trừ lại vì hoàn tiền', due.clawBack],
        ['Đã trả trước đây', due.paid],
      ] as const
    ).map(([label, value]) => (
      <div key={label} className="contents">
        <dt className="text-muted-foreground">{label}</dt>
        <dd className="text-right">{formatVnd(value)}</dd>
      </div>
    ))}
  </dl>
)

function Note(props: { title: string; onClose: () => void; children: React.ReactNode }) {
  return (
    <Dialog open onOpenChange={(open) => !open && props.onClose()}>
      <DialogContent className="grid-cols-1">
        <DialogHeader>
          <DialogTitle className="display pr-8 text-lg">{props.title}</DialogTitle>
        </DialogHeader>
        {props.children}
      </DialogContent>
    </Dialog>
  )
}
