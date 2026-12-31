import { useState } from 'react'
import { type CustomerMatch, putCustomerEnrolment } from '@/api/generated/api'
import { ActionDialog } from '@/components/action-dialog'
import { LabeledField } from '@/components/labeled-field'
import { Input } from '@/components/ui/input'
import { CustomerPick } from './customer-pick'

type Props = {
  title: string
  submitLabel: string
  addLabel?: string
  onChosen: (customer: CustomerMatch) => unknown
  onClose: () => void
}

/** Khách mới thì thu ngân ghi tên, số ngay tại đây; mức nợ vẫn chỉ quản lý đặt. */
export function CustomerDialog({
  title,
  submitLabel,
  addLabel = 'Thêm khách',
  onChosen,
  onClose,
}: Props) {
  const [id] = useState(() => crypto.randomUUID())
  const [picked, setPicked] = useState<CustomerMatch | null>(null)
  const [adding, setAdding] = useState(false)
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  return (
    <ActionDialog
      title={adding ? 'Thêm khách mới' : title}
      submitLabel={adding ? addLabel : submitLabel}
      onClose={onClose}
      onSubmit={async () => {
        if (!adding && !picked) return 'Chọn khách'
        if (adding && !name.trim()) return 'Nhập tên khách'
        if (adding && !phone.trim()) return 'Nhập số điện thoại'
        const customer = adding
          ? await putCustomerEnrolment(id, { name: name.trim(), phone: phone.trim() })
          : picked
        if (customer) await onChosen(customer)
        return undefined
      }}
    >
      {adding ? (
        <>
          <LabeledField label="Tên khách" required>
            {(c) => (
              <Input
                placeholder="Chị Lan"
                {...c}
                autoComplete="off"
                maxLength={100}
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            )}
          </LabeledField>
          <LabeledField label="Số điện thoại" required hint="Hỏi khách trước khi ghi">
            {(c) => (
              <Input
                placeholder="0901 234 567"
                {...c}
                type="tel"
                autoComplete="off"
                maxLength={20}
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
              />
            )}
          </LabeledField>
        </>
      ) : (
        <CustomerPick
          value={picked}
          onChange={setPicked}
          onAdd={(typed) => {
            // Gõ toàn số thì đó là số điện thoại, không phải tên.
            if (/^[\d\s.+()-]+$/.test(typed)) setPhone(typed)
            else setName(typed)
            setAdding(true)
          }}
        />
      )}
    </ActionDialog>
  )
}
