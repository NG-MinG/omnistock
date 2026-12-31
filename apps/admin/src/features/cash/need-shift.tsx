import { useNavigate } from '@tanstack/react-router'
import type { StoreView } from '@/api/generated/api'
import { ActionDialog } from '@/components/action-dialog'
import { useTenant } from '@/session/tenant'

/** Tiền vào ra phải thuộc ca của một người, nên chưa mở ca thì dẫn đi mở. */
export function NeedShift({ store, onClose }: { store: StoreView; onClose: () => void }) {
  const tenant = useTenant()
  const navigate = useNavigate()
  return (
    <ActionDialog
      title="Bạn chưa mở ca"
      description="Tiền thu phải nằm trong ca của người thu. Mở ca rồi quay lại đây."
      submitLabel="Mở ca"
      onClose={onClose}
      onSubmit={async () => {
        await navigate({
          to: '/shops/$tenantId/shifts',
          params: { tenantId: tenant.id },
          search: { store: store.id },
        })
        return undefined
      }}
    />
  )
}
