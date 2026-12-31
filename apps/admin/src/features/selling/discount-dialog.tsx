import { useState } from 'react'
import {
  type DiscountRequestReason,
  type OrderView,
  putDiscount,
  putGift,
  type StoreView,
  useGetDiscountPolicy,
} from '@/api/generated/api'
import { ActionDialog } from '@/components/action-dialog'
import { ChoiceGrid } from '@/components/choice-grid'
import { LabeledField } from '@/components/labeled-field'
import { MoneyInput } from '@/components/money-input'
import { Input } from '@/components/ui/input'
import { toast } from '@/components/ui/toast'
import { UnitInput } from '@/components/unit-input'
import { formatVnd } from '@/lib/format'
import { NOTE_LIMIT, type ReasonChoice, reasonToSend, useReasonChoices } from '@/lib/reasons'
import { say } from '@/lib/wording'
import { useTenant } from '@/session/tenant'
import { DISCOUNT_REASONS, hasWholeDiscount } from './labels'
import { QuantityField } from './quantity-field'

type Kind = 'percent' | 'amount' | 'gift'
const KINDS: { value: Kind; label: string }[] = [
  { value: 'percent', label: 'Giảm %' },
  { value: 'amount', label: 'Giảm tiền' },
  {
    value: 'gift',
    get label() {
      return say('Tặng món')
    },
  },
]
const COMMON = ['5', '10', '15', '20'].map((value) => ({ value, label: `${value}%` }))

export function DiscountDialog(props: { store: StoreView; order: OrderView; onClose: () => void }) {
  const { store, order, onClose } = props
  const { role } = useTenant()
  const policy = useGetDiscountPolicy(store.id).data
  // Giữ mã khi bấm lại sau khi đứt mạng, để không giảm hai lần.
  const [id] = useState(() => crypto.randomUUID())
  const discounted = hasWholeDiscount(order)
  const giftable = order.lines.filter(
    (l) =>
      l.status !== 'VOIDED' &&
      !l.giftId &&
      !l.pendingCancel &&
      !order.discounts.some((d) => d.pending && d.lineId === l.id),
  )
  const kinds = KINDS.filter((k) => (k.value === 'gift' ? giftable.length > 0 : !discounted))
  const [kind, setKind] = useState<Kind>(kinds[0]?.value ?? 'gift')
  const [percent, setPercent] = useState('')
  const [amount, setAmount] = useState<number | null>(null)
  const [lineId, setLineId] = useState('')
  const [quantity, setQuantity] = useState('1')
  const [reason, setReason] = useState<ReasonChoice<DiscountRequestReason> | ''>('')
  const reasons = useReasonChoices('DISCOUNT', DISCOUNT_REASONS)
  const [note, setNote] = useState('')
  const line = giftable.find((l) => l.id === lineId)
  const label = {
    percent: `Giảm ${percent || ''}%`,
    amount: `Giảm ${formatVnd(amount ?? 0)}`,
    gift: line ? `Tặng ${quantity}× ${line.name}` : say('Tặng món'),
  }[kind]

  const send = (chosen: ReasonChoice<DiscountRequestReason>) => {
    const why = reasonToSend(chosen, note)
    if (kind === 'gift') {
      return putGift(store.id, lineId, id, { quantity: Number(quantity), ...why })
    }
    const size = kind === 'percent' ? { percent: Number(percent) } : { amount }
    return putDiscount(store.id, order.id, id, { ...size, ...why })
  }

  return (
    <ActionDialog
      title={`Giảm giá ${order.label}`}
      description={rule(role, order.billPrints > 0, policy)}
      submitLabel={label}
      onClose={onClose}
      onSubmit={async () => {
        const [p, q] = [Number(percent), Number(quantity)]
        if (kind === 'percent' && !(Number.isInteger(p) && p >= 1 && p <= 100)) {
          return 'Phần trăm từ 1 tới 100'
        }
        if (kind === 'amount' && !amount) return 'Nhập số tiền giảm'
        if (kind === 'gift' && !line) return say('Chọn món tặng')
        if (kind === 'gift' && line && !(Number.isInteger(q) && q >= 1 && q <= line.quantity)) {
          return say(`Số phần từ 1 tới ${line.quantity}`)
        }
        if (!reason) return 'Chọn lý do'
        if (reason === 'OTHER' && !note.trim()) return 'Ghi rõ lý do'
        const { status } = await send(reason)
        toast.add(
          status === 'PENDING'
            ? { type: 'info', title: `${label}: chờ duyệt`, description: 'Tổng tiền chưa đổi.' }
            : { type: 'success', title: `${label}: đã trừ vào bill` },
        )
        return undefined
      }}
    >
      {kinds.length > 1 && (
        <ChoiceGrid
          legend="Cách giảm"
          columns={3}
          options={kinds}
          value={kind}
          onChange={setKind}
        />
      )}
      {kind === 'percent' && (
        <>
          <ChoiceGrid
            legend="Mức hay dùng"
            columns={4}
            options={COMMON}
            value={percent}
            onChange={setPercent}
          />
          <LabeledField label="Phần trăm giảm" required>
            {(c) => (
              <UnitInput
                placeholder="10"
                {...c}
                unit="%"
                width="w-full max-w-52"
                maxLength={3}
                value={percent}
                onChange={(e) => setPercent(e.target.value.replace(/\D/g, ''))}
              />
            )}
          </LabeledField>
        </>
      )}
      {kind === 'amount' && (
        <LabeledField label="Số tiền giảm" required>
          {(c) => (
            <MoneyInput
              placeholder="20.000"
              step={1000}
              {...c}
              value={amount}
              onChange={setAmount}
            />
          )}
        </LabeledField>
      )}
      {kind === 'gift' && (
        <>
          <ChoiceGrid
            legend={say('Món tặng')}
            options={giftable.map((l) => ({ value: l.id, label: `${l.quantity}× ${l.name}` }))}
            value={lineId}
            onChange={(next) => {
              setLineId(next)
              setQuantity('1')
            }}
          />
          {line && line.quantity > 1 && (
            <QuantityField
              label={say('Số phần tặng')}
              max={line.quantity}
              value={quantity}
              onChange={setQuantity}
            />
          )}
        </>
      )}
      <ChoiceGrid legend="Lý do" options={reasons} value={reason} onChange={setReason} />
      <LabeledField
        label="Ghi chú"
        hint={reason === 'OTHER' ? 'Bắt buộc với lý do khác' : undefined}
      >
        {(c) => (
          <Input
            placeholder="Ví dụ: khách chờ lâu"
            {...c}
            value={note}
            maxLength={NOTE_LIMIT}
            onChange={(e) => setNote(e.target.value)}
          />
        )}
      </LabeledField>
    </ActionDialog>
  )
}

/** Nói trước khi bấm là có phải chờ người khác không. Máy chủ vẫn là nơi quyết định. */
function rule(
  role: string,
  printed: boolean,
  policy: { cashierPercent: number; managerPercent: number } | undefined,
): string | undefined {
  if (role === 'OWNER' || !policy) return undefined
  if (printed) return 'Đã in tạm tính nên cần người khác duyệt.'
  const limit = role === 'MANAGER' ? policy.managerPercent : policy.cashierPercent
  return limit === 0
    ? 'Mọi khoản giảm đều cần quản lý duyệt.'
    : `Tổng giảm quá ${limit}% đơn thì cần người khác duyệt.`
}
