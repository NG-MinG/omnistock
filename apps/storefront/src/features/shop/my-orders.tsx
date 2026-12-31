import { formatVnd } from '@omnistock/shared/format'
import { ApiError } from '@omnistock/shared/request'
import { type UseQueryResult, useQueryClient } from '@tanstack/react-query'
import { Bike, Clock, ReceiptText, Store } from 'lucide-react'
import { useState } from 'react'
import {
  type GuestWebOrder,
  type GuestWebOrderState,
  getListMyWebOrdersQueryKey,
  putMyWebOrderCancelled,
} from '@/api/generated/api'
import { Button } from '@/components/button'
import { clockAt, whenOf } from './times'

type State = { label: string; step: number }

/** `step` 0 là đơn không thành; các bước còn lại vẽ thành thước. */
const STATES: Record<GuestWebOrderState, State> = {
  WAITING: { label: 'Chờ cửa hàng nhận', step: 1 },
  ACCEPTED: { label: 'Đã nhận, chờ tới giờ', step: 2 },
  PREPARING: { label: 'Đang chuẩn bị', step: 2 },
  DELIVERING: { label: 'Đang giao', step: 3 },
  DELIVERED: { label: 'Đã giao', step: 4 },
  DONE: { label: 'Đã xong', step: 4 },
  RETURNED: { label: 'Chưa giao được', step: 0 },
  REJECTED: { label: 'Cửa hàng không nhận', step: 0 },
  CANCELLED: { label: 'Đã hủy', step: 0 },
  EXPIRED: { label: 'Cửa hàng chưa kịp nhận', step: 0 },
}
const LIVE: GuestWebOrderState[] = ['WAITING', 'ACCEPTED', 'PREPARING', 'DELIVERING', 'RETURNED']

export const isLive = (o: GuestWebOrder) => LIVE.includes(o.state)

type Props = { orders: UseQueryResult<GuestWebOrder[], unknown>; onMenu: () => void }

export function MyOrders({ orders, onMenu }: Props) {
  if (!orders.data) {
    return (
      <div role="status" className="grid justify-items-center gap-4 py-16 text-muted-foreground">
        {orders.isError ? (
          <>
            <p>Chưa tải được đơn của bạn.</p>
            <Button look="soft" onClick={() => void orders.refetch()}>
              Thử lại
            </Button>
          </>
        ) : (
          <p>Đang tải…</p>
        )}
      </div>
    )
  }
  if (orders.data.length === 0) {
    return (
      <div className="grid justify-items-center gap-4 py-16 text-center text-muted-foreground">
        <ReceiptText aria-hidden className="size-10 text-primary" strokeWidth={1.5} />
        <p>Bạn chưa đặt đơn nào trên máy này.</p>
        <Button look="soft" onClick={onMenu}>
          Chọn hàng
        </Button>
      </div>
    )
  }
  return (
    <ul aria-label="Đơn của tôi" className="grid gap-3">
      {orders.data.map((o) => (
        <Order key={o.id} order={o} />
      ))}
    </ul>
  )
}

function Order({ order: o }: { order: GuestWebOrder }) {
  const queries = useQueryClient()
  const [asking, setAsking] = useState(false)
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState<string>()
  const { label, step } = STATES[o.state]
  const Way = o.delivery ? Bike : Store

  async function cancel() {
    setBusy(true)
    try {
      await putMyWebOrderCancelled(o.id)
      setAsking(false)
    } catch (error) {
      setProblem(error instanceof ApiError ? error.message : 'Có lỗi xảy ra. Thử lại sau.')
    } finally {
      setBusy(false)
      void queries.invalidateQueries({ queryKey: getListMyWebOrdersQueryKey() })
    }
  }

  return (
    <li className="sheet p-4">
      <div className="flex items-start justify-between gap-3">
        <h2
          className={`display text-lg ${o.state === 'RETURNED' ? 'text-warn-ink' : step === 0 ? 'text-gone-ink' : ''}`}
        >
          {label}
        </h2>
        <p className="shrink-0 pt-0.5 text-muted-foreground text-sm tabular-nums">
          {whenOf(o.placedAt)}
        </p>
      </div>
      {step > 0 && <Steps now={step} delivery={o.delivery} />}
      <p className="flex flex-wrap gap-x-4 gap-y-1 pt-2 text-muted-foreground text-sm">
        <span className="flex items-center gap-1.5">
          <Way aria-hidden className="size-4" />
          {o.delivery ? 'Giao tận nơi' : 'Đến lấy'}
        </span>
        {o.dueAt && (
          <span className="flex items-center gap-1.5">
            <Clock aria-hidden className="size-4" />
            Hẹn {whenOf(o.dueAt)}
          </span>
        )}
      </p>
      {o.reason && <p className="pt-2">{o.reason}</p>}
      <ul className="mt-3 divide-y border-y">
        {o.lines.map((l, i) => (
          <li key={i} className="flex justify-between gap-3 py-2.5">
            <span className="min-w-0">
              <span className="tabular-nums">{l.quantity} × </span>
              {l.name}
              {(l.options.length > 0 || l.note) && (
                <span className="block text-muted-foreground text-sm">
                  {[...l.options, l.note].filter(Boolean).join(', ')}
                </span>
              )}
            </span>
            <span className="shrink-0 tabular-nums">{formatVnd(l.amount)}</span>
          </li>
        ))}
        {o.deliveryFee > 0 && (
          <li className="flex justify-between gap-3 py-2.5">
            Phí giao
            <span className="tabular-nums">{formatVnd(o.deliveryFee)}</span>
          </li>
        )}
      </ul>
      <p className="flex items-baseline justify-between pt-3 font-medium">
        {o.state === 'DONE' ? 'Đã trả' : 'Tổng cộng'}
        <span className="display text-lg tabular-nums">{formatVnd(o.total)}</span>
      </p>
      {problem && (
        <p role="alert" className="pt-2 text-destructive">
          {problem}
        </p>
      )}
      {o.state === 'WAITING' &&
        (asking ? (
          <div className="grid grid-cols-2 gap-2 pt-3">
            <Button look="soft" className="px-2" onClick={() => setAsking(false)}>
              Giữ đơn
            </Button>
            <Button className="px-2" disabled={busy} onClick={() => void cancel()}>
              Hủy đơn này
            </Button>
          </div>
        ) : (
          <div className="flex items-center justify-between gap-3 pt-3">
            <p className="text-muted-foreground text-sm">
              Cửa hàng trả lời trước {clockAt(o.expiresAt)}.
            </p>
            <Button look="soft" onClick={() => setAsking(true)}>
              Hủy đơn
            </Button>
          </div>
        ))}
    </li>
  )
}

/** Thước các bước. Tên bước đang tới đã là tiêu đề nên thước không ghi chữ. */
function Steps({ now, delivery }: { now: number; delivery: boolean }) {
  const steps = delivery ? [1, 2, 3, 4] : [1, 2, 4]
  return (
    <div aria-hidden className="flex gap-1.5 pt-3">
      {steps.map((s) => (
        <span
          key={s}
          className={`h-1.5 flex-1 rounded-full ${s <= now ? 'bg-primary' : 'bg-secondary'}`}
        />
      ))}
    </div>
  )
}
