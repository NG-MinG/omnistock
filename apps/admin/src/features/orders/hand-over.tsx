import { PackageCheck } from 'lucide-react'
import {
  putCounterSaleHandedOver,
  putDeliveryHandedOver,
  putTakeawayHandedOver,
  type StoreView,
} from '@/api/generated/api'
import { Button } from '@/components/ui/button'
import type { OrderKind } from '@/lib/order-kind'
import { useAction } from '@/lib/use-action'

type Props = {
  store: StoreView
  order: { id: string; label: string; kind: OrderKind }
  /** Trong bảng, các nút giống nhau nên phải đọc được là của đơn nào. */
  inRow?: boolean
}

type Given = Props['order']

export function handOver(store: StoreView, order: Given) {
  if (order.kind === 'COUNTER') return putCounterSaleHandedOver(store.id, order.id)
  if (order.kind === 'DELIVERY') return putDeliveryHandedOver(store.id, order.id)
  return putTakeawayHandedOver(store.id, order.id)
}

/** Giao cả đơn cho khách rồi đóng đơn. */
export function HandOver({ store, order, inRow }: Props) {
  const { run, busy } = useAction()
  return (
    <Button
      disabled={busy}
      onClick={() =>
        void run('Chưa giao được', () => handOver(store, order), `Đã giao ${order.label}`)
      }
    >
      <PackageCheck aria-hidden />
      Giao khách
      {inRow && <span className="sr-only"> {order.label}</span>}
    </Button>
  )
}
