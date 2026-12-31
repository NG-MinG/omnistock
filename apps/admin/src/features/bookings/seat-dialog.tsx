import { useNavigate } from '@tanstack/react-router'
import { useState } from 'react'
import {
  type BookingView,
  putBookingSeated,
  type StoreView,
  useGetFloor,
} from '@/api/generated/api'
import { ActionDialog } from '@/components/action-dialog'
import { LabeledField } from '@/components/labeled-field'
import { PickOne } from '@/components/pick-one'
import { useTenant } from '@/session/tenant'

type Props = {
  store: StoreView
  booking: Pick<BookingView, 'id' | 'guestName' | 'guests' | 'tableId'>
  onClose: () => void
}

/** Khách đặt đã tới: mở bàn trống, hoặc gắn vào bàn đã lỡ mở sẵn cho họ. */
export function SeatDialog({ store, booking, onClose }: Props) {
  const tenant = useTenant()
  const navigate = useNavigate()
  const floor = useGetFloor(store.id)
  const tables = floor.data ?? []
  const free = tables.filter((t) => !t.sessionId)
  const busy = tables.filter((t) => t.sessionId)
  const [picked, setPicked] = useState<string>()
  // Bàn đã giữ mà đang có khách thì không chọn sẵn: có thể là khách khác.
  const table = picked
    ? tables.find((t) => t.id === picked)
    : free.find((t) => t.id === booking.tableId)
  const taken = !picked && busy.find((t) => t.id === booking.tableId)
  const opened = !!table?.sessionId
  return (
    <ActionDialog
      title={`${booking.guestName} đã tới, ${booking.guests} khách`}
      {...(taken && { description: `${taken.name} đang có khách.` })}
      submitLabel={table ? `${opened ? 'Gắn vào' : 'Mở'} ${table.name}` : 'Mở bàn'}
      onClose={onClose}
      onSubmit={async () => {
        if (!table) return 'Chọn một bàn'
        const { sessionId } = await putBookingSeated(store.id, booking.id, {
          tableId: table.id,
          ...(opened && { alreadySeated: true }),
        })
        if (sessionId) {
          await navigate({
            to: '/shops/$tenantId/tables/$sessionId',
            params: { tenantId: tenant.id, sessionId },
            search: { store: store.id, view: 'add-items' },
          })
        }
        return undefined
      }}
    >
      <LabeledField label="Bàn" required>
        {(c) => (
          <PickOne
            {...c}
            value={table?.id ?? ''}
            placeholder="Chọn bàn"
            options={[
              ...free.map((t) => ({ value: t.id, label: t.name, group: t.area })),
              ...busy.map((t) => ({ value: t.id, label: t.name, group: 'Đã ngồi sẵn' })),
            ]}
            onChange={setPicked}
          />
        )}
      </LabeledField>
    </ActionDialog>
  )
}
