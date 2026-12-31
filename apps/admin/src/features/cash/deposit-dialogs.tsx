import { useState } from 'react'
import {
  type BookingView,
  type DepositView,
  putDeposit,
  putDepositKept,
  putDepositReturn,
  type StoreView,
  useGetMyShift,
} from '@/api/generated/api'
import { ActionDialog } from '@/components/action-dialog'
import { LabeledField } from '@/components/labeled-field'
import { MoneyInput } from '@/components/money-input'
import { Input } from '@/components/ui/input'
import { toast } from '@/components/ui/toast'
import { formatVnd } from '@/lib/format'
import { sayFor } from '@/lib/wording'
import { NeedShift } from './need-shift'

type Base = { store: StoreView; onClose: () => void }

export function TakeDeposit({ store, booking, onClose }: Base & { booking?: BookingView }) {
  const shift = useGetMyShift(store.id)
  const [id] = useState(() => crypto.randomUUID())
  const [guestName, setGuestName] = useState(booking?.guestName ?? '')
  const [phone, setPhone] = useState(booking?.phone ?? '')
  const [amount, setAmount] = useState<number | null>(null)
  const [note, setNote] = useState('')
  if (shift.data && !shift.data.shift) return <NeedShift store={store} onClose={onClose} />
  return (
    <ActionDialog
      title={booking ? `Nhận cọc của ${booking.guestName}` : 'Nhận cọc'}
      description="Cho khách xem lại số tiền trước khi bấm. Tiền cọc chưa tính vào doanh thu."
      submitLabel={amount ? `Đã nhận ${formatVnd(amount)} tiền mặt` : 'Nhận cọc'}
      onClose={onClose}
      onSubmit={async () => {
        if (!guestName.trim()) return 'Nhập tên khách'
        if (!amount) return 'Nhập số tiền cọc'
        await putDeposit(store.id, id, {
          guestName,
          phone: phone || null,
          amount,
          note: note || null,
          bookingId: booking?.id ?? null,
        })
        toast.add({ type: 'success', title: `Đã nhận cọc ${formatVnd(amount)}` })
        return undefined
      }}
    >
      {!booking && (
        <>
          <LabeledField label="Tên khách" required>
            {(c) => (
              <Input
                placeholder="Ví dụ: Chị Lan"
                {...c}
                value={guestName}
                maxLength={60}
                onChange={(e) => setGuestName(e.target.value)}
              />
            )}
          </LabeledField>
          <LabeledField label="Số điện thoại">
            {(c) => (
              <Input
                placeholder="0901 234 567"
                {...c}
                type="tel"
                value={phone}
                maxLength={20}
                onChange={(e) => setPhone(e.target.value)}
              />
            )}
          </LabeledField>
        </>
      )}
      <LabeledField label="Tiền cọc" required>
        {(c) => <MoneyInput {...c} value={amount} onChange={setAmount} />}
      </LabeledField>
      <LabeledField label="Cọc cho việc gì">
        {(c) => (
          <Input
            placeholder={sayFor('Ví dụ: tiệc 20 người', 'Ví dụ: đặt bánh sinh nhật')}
            {...c}
            value={note}
            maxLength={200}
            onChange={(e) => setNote(e.target.value)}
          />
        )}
      </LabeledField>
    </ActionDialog>
  )
}

export function ReturnDeposit({ store, deposit: d, onClose }: Base & { deposit: DepositView }) {
  const shift = useGetMyShift(store.id)
  const [id] = useState(() => crypto.randomUUID())
  const [left] = useState(d.left)
  const [amount, setAmount] = useState<number | null>(left)
  const [reason, setReason] = useState('')
  if (shift.data && !shift.data.shift) return <NeedShift store={store} onClose={onClose} />
  return (
    <ActionDialog
      title={`Trả cọc cho ${d.guestName}`}
      description="Lấy từ ngăn tiền ca của bạn. Người khác duyệt sau."
      submitLabel={`Trả ${formatVnd(amount ?? 0)} tiền mặt`}
      onClose={onClose}
      onSubmit={async () => {
        if (!amount) return 'Nhập số tiền trả'
        if (amount > left) return `Chỉ còn giữ ${formatVnd(left)}`
        if (!reason.trim()) return 'Nhập lý do'
        await putDepositReturn(store.id, d.id, id, { amount, reason })
        return undefined
      }}
    >
      <LabeledField label="Số tiền trả" required>
        {(c) => <MoneyInput {...c} value={amount} onChange={setAmount} />}
      </LabeledField>
      <LabeledField label="Lý do" required>
        {(c) => (
          <Input
            placeholder="Ví dụ: khách báo hủy trước 2 ngày"
            {...c}
            value={reason}
            maxLength={200}
            onChange={(e) => setReason(e.target.value)}
          />
        )}
      </LabeledField>
    </ActionDialog>
  )
}

export function KeepDeposit({ store, deposit: d, onClose }: Base & { deposit: DepositView }) {
  const [left] = useState(d.left)
  const [reason, setReason] = useState('')
  return (
    <ActionDialog
      title={`Giữ cọc của ${d.guestName}`}
      description="Khách không lấy lại được khoản này. Không đảo lại được."
      submitLabel={`Giữ ${formatVnd(left)}`}
      onClose={onClose}
      onSubmit={async () => {
        if (!reason.trim()) return 'Nhập lý do'
        await putDepositKept(store.id, d.id, { amount: left, reason })
        return undefined
      }}
    >
      <LabeledField label="Lý do" required>
        {(c) => (
          <Input
            placeholder="Ví dụ: khách không tới, đã báo trước điều kiện"
            {...c}
            value={reason}
            maxLength={200}
            onChange={(e) => setReason(e.target.value)}
          />
        )}
      </LabeledField>
    </ActionDialog>
  )
}
