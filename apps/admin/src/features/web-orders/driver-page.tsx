import { Banknote, Bike, CircleCheck, Phone } from 'lucide-react'
import { useState } from 'react'
import {
  putWebOrderDelivered,
  type StoreView,
  useListWebOrders,
  type WebOrderView,
} from '@/api/generated/api'
import { EmptyState } from '@/components/empty-state'
import { PageHeader } from '@/components/page-header'
import { LoadError, LoadingPage } from '@/components/page-states'
import { Section } from '@/components/section'
import { Button, buttonVariants } from '@/components/ui/button'
import { formatVnd } from '@/lib/format'
import { useAction } from '@/lib/use-action'
import { say } from '@/lib/wording'
import { ReturnDialog } from './order-actions'
import { OrderFacts, OrderLines } from './order-sheet'
import { carriedBy, guestOf } from './stage'

/** Màn duy nhất của tài xế, dùng một tay ngoài đường: đơn đang giao, rồi số tiền phải nộp. */
export function DriverPage({ store }: { store: StoreView }) {
  const orders = useListWebOrders(store.id, { query: { refetchInterval: 10_000 } })
  const { run, busy } = useAction()
  const [returning, setReturning] = useState<WebOrderView | null>(null)
  if (orders.isPending) return <LoadingPage shape="list" />
  if (!orders.data) return <LoadError error={orders.error} retry={() => void orders.refetch()} />
  const going = orders.data.filter((o) => o.state === 'DELIVERING')
  const [held] = carriedBy(orders.data)
  return (
    <>
      <PageHeader
        title="Đơn giao"
        hint="Bấm Đã giao khi khách đã nhận hàng và trả đủ tiền. Tiền nằm ở mục Phải nộp tới khi thu ngân nhận."
      />
      {going.length === 0 && !held && (
        <EmptyState icon={Bike} title="Chưa có đơn nào giao cho bạn." detail="Đơn mới tự hiện." />
      )}
      {going.length > 0 && (
        <ul aria-label="Đang giao" className="grid gap-3 py-4 md:grid-cols-2 xl:grid-cols-3">
          {going.map((o) => (
            <li key={o.id} className="flex flex-col gap-3 rounded-tile bg-card p-4 lift-1">
              <div className="flex items-start justify-between gap-3">
                <h2 className="display min-w-0 break-words text-lg">{guestOf(o)}</h2>
                <span className="display shrink-0 text-lg text-primary tabular-nums">
                  {formatVnd(o.due ?? o.total)}
                </span>
              </div>
              <OrderFacts order={{ ...o, driverName: null }} />
              <details className="group">
                <summary className="flex min-h-11 cursor-pointer items-center font-normal text-primary">
                  {say(`${o.lines.reduce((sum, l) => sum + l.quantity, 0)} món trong đơn`)}
                </summary>
                <OrderLines order={o} />
              </details>
              <div className="mt-auto grid grid-cols-2 gap-2">
                <a
                  href={`tel:${o.phone}`}
                  className={buttonVariants({ variant: 'secondary', size: 'lg' })}
                >
                  <Phone aria-hidden />
                  Gọi khách
                </a>
                <Button
                  variant="secondary"
                  size="lg"
                  aria-label={`Không giao được cho ${guestOf(o)}`}
                  onClick={() => setReturning(o)}
                >
                  Không giao được
                </Button>
                <Button
                  size="lg"
                  className="col-span-2"
                  disabled={busy}
                  aria-label={`Đã giao, thu ${formatVnd(o.due ?? 0)} của ${guestOf(o)}`}
                  onClick={() =>
                    void run(
                      'Chưa ghi được',
                      () => putWebOrderDelivered(store.id, o.id),
                      `Đã giao cho ${guestOf(o)}`,
                    )
                  }
                >
                  <CircleCheck aria-hidden />
                  Đã giao, thu {formatVnd(o.due ?? 0)}
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}
      {held && (
        <Section title="Phải nộp thu ngân" count={held.orders.length}>
          <p className="display flex items-center gap-2.5 pb-3 text-2xl text-primary tabular-nums">
            <Banknote aria-hidden className="size-7" />
            {formatVnd(held.amount)}
          </p>
          <ul className="divide-y border-t">
            {held.orders.map((o) => (
              <li key={o.id} className="flex min-h-12 items-center justify-between gap-3">
                <span className="min-w-0 truncate" title={guestOf(o)}>
                  {guestOf(o)}
                </span>
                <span className="shrink-0 font-medium tabular-nums">{formatVnd(o.due ?? 0)}</span>
              </li>
            ))}
          </ul>
        </Section>
      )}
      {returning && (
        <ReturnDialog store={store} order={returning} onClose={() => setReturning(null)} />
      )}
    </>
  )
}
