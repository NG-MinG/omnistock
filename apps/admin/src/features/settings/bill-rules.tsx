import { useState } from 'react'
import {
  putCashRounding,
  putDiscountPolicy,
  putServiceCharge,
  type StoreView,
  useGetCashRounding,
  useGetDiscountPolicy,
  useGetServiceCharge,
} from '@/api/generated/api'
import { ActionDialog } from '@/components/action-dialog'
import { ChoiceGrid } from '@/components/choice-grid'
import { LabeledField } from '@/components/labeled-field'
import { UnitInput } from '@/components/unit-input'
import { formatVnd } from '@/lib/format'
import { say } from '@/lib/wording'

/** Ô nhập lấy số ban đầu một lần, nên phải là số vừa tải, không phải số còn trong bộ nhớ đệm. */
const FRESH = { query: { refetchOnMount: 'always' } } as const

export function DiscountLimits(props: { store: StoreView; onClose: () => void }) {
  const policy = useGetDiscountPolicy(props.store.id, FRESH)
  // Chờ số đang dùng rồi mới hiện ô, để không lưu đè bằng số đoán.
  return policy.isFetchedAfterMount && policy.data ? (
    <DiscountLimitsForm {...props} now={policy.data} />
  ) : null
}

function DiscountLimitsForm(props: {
  store: StoreView
  now: { cashierPercent: number; managerPercent: number }
  onClose: () => void
}) {
  const [cashier, setCashier] = useState(String(props.now.cashierPercent))
  const [manager, setManager] = useState(String(props.now.managerPercent))
  const digits = (text: string) => text.replace(/\D/g, '')
  return (
    <ActionDialog
      title={`Mức giảm giá ở ${props.store.name}`}
      description="Trong mức này thì giảm ngay. Quá mức, hoặc đã in tạm tính, thì phải có người khác duyệt."
      submitLabel="Lưu mức giảm"
      onClose={props.onClose}
      onSubmit={async () => {
        const [cashierPercent, managerPercent] = [Number(cashier), Number(manager)]
        if (!cashier || !manager || cashierPercent > 100 || managerPercent > 100) {
          return 'Nhập số từ 0 tới 100'
        }
        if (cashierPercent > managerPercent) return 'Mức của thu ngân không được cao hơn quản lý'
        await putDiscountPolicy(props.store.id, { cashierPercent, managerPercent })
        return undefined
      }}
    >
      <LabeledField label="Thu ngân tự giảm tối đa" hint="0 là lúc nào cũng phải xin">
        {(c) => (
          <UnitInput
            placeholder="5"
            {...c}
            unit="%"
            width="w-full max-w-52"
            maxLength={3}
            value={cashier}
            onChange={(e) => setCashier(digits(e.target.value))}
          />
        )}
      </LabeledField>
      <LabeledField label="Quản lý tự giảm và duyệt tối đa">
        {(c) => (
          <UnitInput
            placeholder="20"
            {...c}
            unit="%"
            width="w-full max-w-52"
            maxLength={3}
            value={manager}
            onChange={(e) => setManager(digits(e.target.value))}
          />
        )}
      </LabeledField>
    </ActionDialog>
  )
}

const MAX_SERVICE = 30

export function ServiceCharge(props: { store: StoreView; onClose: () => void }) {
  const charge = useGetServiceCharge(props.store.id, FRESH)
  return charge.isFetchedAfterMount && charge.data ? (
    <ServiceChargeForm {...props} now={charge.data.percent} />
  ) : null
}

function ServiceChargeForm(props: { store: StoreView; now: number; onClose: () => void }) {
  const [percent, setPercent] = useState(String(props.now))
  return (
    <ActionDialog
      title={`Phí dịch vụ ở ${props.store.name}`}
      description="Cộng vào bill tại bàn, sau khi giảm giá. Bàn đang mở giữ mức cũ."
      submitLabel="Lưu phí dịch vụ"
      onClose={props.onClose}
      onSubmit={async () => {
        if (!percent || Number(percent) > MAX_SERVICE) return `Nhập số từ 0 tới ${MAX_SERVICE}`
        await putServiceCharge(props.store.id, { percent: Number(percent) })
        return undefined
      }}
    >
      <LabeledField label={say('Phần trăm trên tiền món')} hint="0 là không thu">
        {(c) => (
          <UnitInput
            placeholder="5"
            {...c}
            unit="%"
            width="w-full max-w-52"
            maxLength={2}
            value={percent}
            onChange={(e) => setPercent(e.target.value.replace(/\D/g, ''))}
          />
        )}
      </LabeledField>
    </ActionDialog>
  )
}

const ROUNDINGS = [
  { value: '0', label: 'Không' },
  { value: '500', label: formatVnd(500) },
  { value: '1000', label: formatVnd(1000) },
]

export function Rounding(props: { store: StoreView; onClose: () => void }) {
  const rounding = useGetCashRounding(props.store.id, FRESH)
  return rounding.isFetchedAfterMount && rounding.data ? (
    <RoundingForm {...props} now={rounding.data.unit} />
  ) : null
}

function RoundingForm(props: { store: StoreView; now: number; onClose: () => void }) {
  const [unit, setUnit] = useState(String(props.now))
  return (
    <ActionDialog
      title={`Làm tròn tiền mặt ở ${props.store.name}`}
      description="Khách trả hết bằng tiền mặt thì bớt phần lẻ, không bao giờ thu thêm. Tổng bill không đổi."
      submitLabel="Lưu mức làm tròn"
      onClose={props.onClose}
      onSubmit={async () => {
        await putCashRounding(props.store.id, { unit: Number(unit) })
        return undefined
      }}
    >
      <ChoiceGrid
        legend="Bớt phần lẻ dưới"
        columns={3}
        options={ROUNDINGS}
        value={unit}
        onChange={setUnit}
      />
    </ActionDialog>
  )
}
