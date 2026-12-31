import { useState } from 'react'
import { type CourierView, putCourier } from '@/api/generated/api'
import { ActionDialog } from '@/components/action-dialog'
import { ActiveField } from '@/components/active-field'
import { LabeledField } from '@/components/labeled-field'
import { Input } from '@/components/ui/input'

type Props = { original: CourierView | null; onClose: () => void }

export function CourierEditor({ original, onClose }: Props) {
  const [id] = useState(() => original?.id ?? crypto.randomUUID())
  const [name, setName] = useState(original?.name ?? '')
  const [phone, setPhone] = useState(original?.phone ?? '')
  const [active, setActive] = useState(original?.active ?? true)
  return (
    <ActionDialog
      title={original ? original.name : 'Thêm đơn vị giao hàng'}
      submitLabel="Lưu đơn vị"
      onClose={onClose}
      onSubmit={async () => {
        if (!name.trim()) return 'Nhập tên'
        await putCourier(id, {
          name: name.trim(),
          phone: phone.trim() || null,
          active,
          version: original?.version ?? null,
        })
        return undefined
      }}
    >
      <LabeledField label="Tên" required>
        {(c) => (
          <Input
            placeholder="Ví dụ: Giao Hàng Nhanh, xe ôm anh Tư"
            {...c}
            autoComplete="off"
            maxLength={60}
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
        )}
      </LabeledField>
      <LabeledField label="Số điện thoại">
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
      {original && (
        <ActiveField
          label="Còn gửi hàng"
          hint="Tắt thì không hiện khi giao đơn. Tiền họ còn giữ vẫn đối soát được."
          checked={active}
          onChange={setActive}
        />
      )}
    </ActionDialog>
  )
}
