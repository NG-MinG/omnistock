import { PackageCheck } from 'lucide-react'
import { useState } from 'react'
import {
  putCounterSaleHandedOver,
  putDeliveryHandedOver,
  putTakeawayHandedOver,
  type StoreView,
} from '@/api/generated/api'
import { ActionDialog } from '@/components/action-dialog'
import { Button } from '@/components/ui/button'
import type { OrderKind } from '@/lib/order-kind'
import { useAction } from '@/lib/use-action'
import { say } from '@/lib/wording'

type Props = {
  store: StoreView
  order: { id: string; label: string; kind: OrderKind }
  /** Số phần bếp chưa báo xong. */
  cooking: number
  /** Trong bảng, các nút giống nhau nên phải đọc được là của đơn nào. */
  inRow?: boolean
}

type Given = Props['order']

export function handOver(store: StoreView, order: Given) {
  if (order.kind === 'COUNTER') return putCounterSaleHandedOver(store.id, order.id)
  if (order.kind === 'DELIVERY') return putDeliveryHandedOver(store.id, order.id)
  return putTakeawayHandedOver(store.id, order.id)
}

/** Giao cả đơn không có bàn rồi đóng đơn. Bếp chưa báo xong thì hỏi lại, không chặn. */
export function HandOver({ store, order, cooking, inRow }: Props) {
  const { run, busy } = useAction()
  const [asking, setAsking] = useState(false)
  const give = () => handOver(store, order)
  const done = `Đã giao ${order.label}`
  return (
    <>
      <Button
        disabled={busy}
        onClick={() => (cooking > 0 ? setAsking(true) : void run('Chưa giao được', give, done))}
      >
        <PackageCheck aria-hidden />
        Giao khách
        {inRow && <span className="sr-only"> {order.label}</span>}
      </Button>
      {asking && (
        <ActionDialog
          title={`Giao ${order.label}?`}
          description={say(
            `Bếp chưa báo xong ${cooking} phần. Giao rồi thì các món này rời màn hình bếp.`,
          )}
          submitLabel="Vẫn giao"
          onClose={() => setAsking(false)}
          onSubmit={async () => {
            await give()
            return undefined
          }}
        />
      )}
    </>
  )
}
