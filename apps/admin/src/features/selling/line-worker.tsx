import { Scissors, UserPen } from 'lucide-react'
import { useState } from 'react'
import {
  type OrderLineView,
  type OrderView,
  putLineWorker,
  type StoreView,
  useListWorkers,
} from '@/api/generated/api'
import { ActionDialog } from '@/components/action-dialog'
import { LabeledField } from '@/components/labeled-field'
import { Meta } from '@/components/meta'
import { PickOne } from '@/components/pick-one'
import { Button } from '@/components/ui/button'
import { can } from '@/session/rights'
import { useTenant } from '@/session/tenant'
import { handlesCash, isManager } from './labels'

const NOBODY = { value: '', label: 'Chưa ghi' }

/** Đơn đã đóng thì chỉ quản lý sửa được, và máy chủ ghi nhật ký. */
export function LineWorker({
  store,
  order,
  line,
}: {
  store: StoreView
  order: OrderView
  line: OrderLineView
}) {
  const tenant = useTenant()
  const [open, setOpen] = useState(false)
  const allowed =
    line.service &&
    line.status !== 'VOIDED' &&
    can(tenant, 'ORDER', 'COUNTER') &&
    (order.status === 'OPEN'
      ? handlesCash(tenant.role)
      : order.status === 'COMPLETED' && isManager(tenant.role))
  const workers = useListWorkers(store.id, { query: { enabled: allowed } })
  const people = (workers.data ?? []).filter((w) => w.active)
  if (!line.workerName && (!allowed || people.length === 0)) return null
  const change = line.workerName ? 'Đổi người' : 'Ghi người làm'
  return (
    <span className="flex flex-wrap items-center gap-x-2">
      {line.workerName && (
        <span className="text-muted-foreground text-xs">
          <Meta icon={Scissors} label="người làm">
            {line.workerName}
          </Meta>
        </span>
      )}
      {allowed && people.length > 0 && (
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="-ml-2 text-primary"
          aria-label={`${change}: ${line.name}`}
          onClick={() => setOpen(true)}
        >
          <UserPen aria-hidden />
          {change}
        </Button>
      )}
      {open && (
        <WorkerDialog store={store} line={line} people={people} onClose={() => setOpen(false)} />
      )}
    </span>
  )
}

function WorkerDialog(props: {
  store: StoreView
  line: OrderLineView
  people: { id: string; name: string }[]
  onClose: () => void
}) {
  const { store, line, people, onClose } = props
  const [chosen, setChosen] = useState(line.workerId ?? '')
  // Người đã nghỉ không còn trong danh sách, nhưng vẫn phải thấy ai đang được ghi.
  const gone = line.workerId && !people.some((p) => p.id === line.workerId)
  return (
    <ActionDialog
      title={line.name}
      submitLabel="Lưu người làm"
      onClose={onClose}
      onSubmit={async () => {
        await putLineWorker(store.id, line.id, { workerId: chosen || null })
        return undefined
      }}
    >
      <LabeledField label="Người làm">
        {(c) => (
          <PickOne
            {...c}
            value={chosen}
            onChange={setChosen}
            options={[
              NOBODY,
              ...people.map((p) => ({ value: p.id, label: p.name })),
              ...(gone ? [{ value: line.workerId ?? '', label: line.workerName ?? '' }] : []),
            ]}
          />
        )}
      </LabeledField>
    </ActionDialog>
  )
}
