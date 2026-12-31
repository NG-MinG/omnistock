import { useState } from 'react'
import { putDayClose } from '@/api/generated/api'
import { ActionDialog } from '@/components/action-dialog'
import { LabeledField } from '@/components/labeled-field'
import { PickOne } from '@/components/pick-one'
import { formatHour } from '@/lib/format'
import { useReloadTenant, useTenant } from '@/session/tenant'

const HOURS = Array.from({ length: 12 }, (_, hour) => ({
  value: String(hour),
  label: formatHour(hour),
}))

/** Đổi ngày kinh doanh của cả cửa hàng, nên hỏi riêng chứ không gộp với các mức khác. */
export function DayCloseDialog({ onClose }: { onClose: () => void }) {
  const { dayClosesAt } = useTenant()
  const reload = useReloadTenant()
  const [hour, setHour] = useState(String(dayClosesAt))
  return (
    <ActionDialog
      title="Giờ chốt ngày"
      description="Bán trước giờ này vẫn tính cho hôm trước. Số đã ghi giữ nguyên ngày cũ, nên đổi lúc đã đóng cửa."
      submitLabel="Lưu giờ chốt ngày"
      onClose={onClose}
      onSubmit={async () => {
        await putDayClose({ hour: Number(hour) })
        await reload()
        return undefined
      }}
    >
      <LabeledField label="Ngày mới bắt đầu lúc">
        {(c) => <PickOne {...c} options={HOURS} value={hour} onChange={setHour} />}
      </LabeledField>
    </ActionDialog>
  )
}
