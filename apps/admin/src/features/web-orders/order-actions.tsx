import type { LucideIcon } from 'lucide-react'
import {
  Ban,
  Bike,
  CircleHelp,
  MapPinOff,
  PackageX,
  PhoneOff,
  Store,
  TimerOff,
  Truck,
  UserX,
} from 'lucide-react'
import { useState } from 'react'
import {
  putDeliveryHandedOver,
  putPayment,
  putWebOrderDispatched,
  putWebOrderRejected,
  putWebOrderReturned,
  type StoreView,
  useListCouriers,
  useListDeliverers,
  type WebOrderView,
} from '@/api/generated/api'
import { ActionDialog } from '@/components/action-dialog'
import { ChoiceGrid } from '@/components/choice-grid'
import { LabeledField } from '@/components/labeled-field'
import { Input } from '@/components/ui/input'
import { toast } from '@/components/ui/toast'
import { CourierCode, codeProblem } from '@/features/couriers/courier-fields'
import { formatVnd } from '@/lib/format'
import { sayFor } from '@/lib/wording'
import { type Carried, guestOf } from './stage'

type Base = { store: StoreView; order: WebOrderView; onClose: () => void }
type Reason = { value: string; label: string; icon: LucideIcon }
const OTHER = 'OTHER'

/** Lý do có sẵn gửi đi đúng câu đang hiện, vì khách và quản lý đọc lại chính câu đó. */
function useReason(reasons: Reason[]) {
  const [picked, setPicked] = useState('')
  const [text, setText] = useState('')
  return {
    reason: picked === OTHER ? text.trim() : picked,
    fields: (
      <>
        <ChoiceGrid
          legend="Lý do"
          options={[...reasons, { value: OTHER, label: 'Lý do khác', icon: CircleHelp }]}
          value={picked}
          onChange={setPicked}
        />
        {picked === OTHER && (
          <LabeledField label="Ghi rõ" required>
            {(c) => (
              <Input
                placeholder="Viết ngắn gọn"
                {...c}
                value={text}
                maxLength={200}
                onChange={(e) => setText(e.target.value)}
              />
            )}
          </LabeledField>
        )}
      </>
    ),
  }
}

const same = (label: string, icon: LucideIcon): Reason => ({ value: label, label, icon })

export function RejectDialog({ store, order, onClose }: Base) {
  const { reason, fields } = useReason([
    same(sayFor('Hết món', 'Hết hàng'), PackageX),
    same('Quá đông, không kịp', TimerOff),
    same('Ngoài khu vực giao', MapPinOff),
    same('Không gọi được khách', PhoneOff),
  ])
  return (
    <ActionDialog
      title={`Từ chối đơn của ${guestOf(order)}`}
      description="Khách thấy lý do này trên trang của mình. Không nhận lại được."
      submitLabel="Từ chối đơn"
      onClose={onClose}
      onSubmit={async () => {
        if (!reason) return 'Chọn lý do'
        await putWebOrderRejected(store.id, order.id, { reason })
        return undefined
      }}
    >
      {fields}
    </ActionDialog>
  )
}

export function ReturnDialog({ store, order, onClose }: Base) {
  const { reason, fields } = useReason([
    same('Không gọi được khách', PhoneOff),
    same('Khách không nhận', UserX),
    same('Sai địa chỉ', MapPinOff),
    same('Hàng bị hỏng', Ban),
  ])
  return (
    <ActionDialog
      title={`Không giao được cho ${guestOf(order)}`}
      description="Mang hàng về cửa hàng. Khách cũng thấy lý do này."
      submitLabel="Ghi không giao được"
      onClose={onClose}
      onSubmit={async () => {
        if (!reason) return 'Chọn lý do'
        await putWebOrderReturned(store.id, order.id, { reason })
        return undefined
      }}
    >
      {fields}
    </ActionDialog>
  )
}

export function DispatchDialog({ store, order, onClose }: Base) {
  const people = useListDeliverers(store.id)
  const couriers = useListCouriers()
  const [who, setWho] = useState(order.driverId ?? order.courierId ?? '')
  const [code, setCode] = useState(order.courierCode ?? '')
  // Tài xế đứng trước, vì người khác chỉ giao khi thiếu tài xế.
  const options = (people.data ?? [])
    .toSorted((a, b) => Number(b.driver) - Number(a.driver) || a.name.localeCompare(b.name, 'vi'))
    .map((p) => ({ value: p.userId, label: p.name, icon: p.driver ? Bike : Store }))
  const outside = (couriers.data ?? [])
    .filter((c) => c.active)
    .map((c) => ({ value: c.id, label: c.name, icon: Truck }))
  const sentOut = outside.some((c) => c.value === who)
  return (
    <ActionDialog
      title={`Giao cho ${guestOf(order)}`}
      description={`${[order.addressDetail, order.address].filter(Boolean).join(', ')}. Người giao thu ${formatVnd(order.due ?? order.total)}.`}
      submitLabel="Giao đi"
      onClose={onClose}
      onSubmit={async () => {
        if (!who) return 'Chọn người giao'
        const wrong = sentOut && codeProblem(code)
        if (wrong) return wrong
        await putWebOrderDispatched(
          store.id,
          order.id,
          sentOut ? { courierId: who, courierCode: code.trim() || null } : { driverId: who },
        )
        toast.add({ type: 'success', title: 'Đã giao đơn cho người mang đi' })
        return undefined
      }}
    >
      {people.isError && !people.data ? (
        <p role="alert">Chưa tải được danh sách người giao. Đóng rồi mở lại.</p>
      ) : (
        <>
          <ChoiceGrid legend="Người giao" options={options} value={who} onChange={setWho} />
          {outside.length > 0 && (
            <ChoiceGrid legend="Đơn vị giao hàng" options={outside} value={who} onChange={setWho} />
          )}
          {sentOut && <CourierCode value={code} onChange={setCode} />}
        </>
      )}
    </ActionDialog>
  )
}

/** Đơn vị giao hàng thì tiền sang sổ của họ ngay, nên nói rõ ai đang giữ. */
export const deliveredText = (o: WebOrderView) =>
  o.courier && o.due
    ? `Đã giao, ${o.courier} đang giữ ${formatVnd(o.due)}`
    : `Đã giao cho ${guestOf(o)}`

type CollectProps = { store: StoreView; held: Carried; onClose: () => void }

/**
 * Nhận tiền một tài xế nộp cho mọi đơn đang giữ. Mỗi đơn thu riêng rồi đóng riêng; đứt giữa chừng
 * thì bấm lại, mã lần thu giữ nguyên nên đơn đã thu không thu lần hai.
 */
export function CollectDialog({ store, held, onClose }: CollectProps) {
  const [orders] = useState(() =>
    held.orders.map((order) => ({ order, payment: crypto.randomUUID() })),
  )
  const [out, setOut] = useState<ReadonlySet<string>>(new Set())
  const chosen = orders.filter(({ order }) => !out.has(order.id))
  const amount = chosen.reduce((sum, { order }) => sum + (order.due ?? 0), 0)
  return (
    <ActionDialog
      title={`${held.name} nộp tiền`}
      description="Đếm đủ rồi mới bấm. Tiền vào ca đang mở của bạn, đơn đóng lại."
      submitLabel={`Đã nhận ${formatVnd(amount)}`}
      onClose={onClose}
      onSubmit={async () => {
        if (chosen.length === 0) return 'Chọn đơn tài xế nộp tiền'
        for (const { order, payment } of chosen) {
          const due = order.due ?? 0
          if (due > 0) {
            await putPayment(store.id, order.id, payment, { amount: due, tendered: due })
          }
          await putDeliveryHandedOver(store.id, order.id)
        }
        toast.add({ type: 'success', title: `Đã nhận ${formatVnd(amount)} từ ${held.name}` })
        return undefined
      }}
    >
      <fieldset className="min-w-0">
        <legend className="pb-1 font-normal text-sm">Đơn đã giao</legend>
        <ul className="max-h-72 divide-y overflow-y-auto">
          {orders.map(({ order: o }) => (
            <li key={o.id}>
              <label className="flex min-h-12 cursor-pointer items-center gap-3 py-2">
                <input
                  type="checkbox"
                  className="size-5 shrink-0 accent-primary"
                  checked={!out.has(o.id)}
                  onChange={() =>
                    setOut((now) => {
                      const next = new Set(now)
                      if (!next.delete(o.id)) next.add(o.id)
                      return next
                    })
                  }
                />
                <span className="min-w-0 flex-1 truncate" title={guestOf(o)}>
                  {guestOf(o)}
                </span>
                <span className="shrink-0 font-medium tabular-nums">{formatVnd(o.due ?? 0)}</span>
              </label>
            </li>
          ))}
        </ul>
      </fieldset>
    </ActionDialog>
  )
}
