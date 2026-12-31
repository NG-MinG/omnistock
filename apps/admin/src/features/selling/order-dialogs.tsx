import { Banknote, HandCoins, NotebookPen, PiggyBank, Truck } from 'lucide-react'
import { useState } from 'react'
import {
  type CancelItemRequestReason,
  type CustomerMatch,
  type OrderLineView,
  type OrderView,
  type PaymentView,
  putCancelRequest,
  putChannelPayment,
  putCourierPayment,
  putCredit,
  putDepositUse,
  putPayment,
  putRefund,
  putSessionTable,
  putSurchargeWaived,
  type StoreView,
  useGetCashRounding,
  useGetFloor,
  useGetMyShift,
  useListCouriers,
  useListDeposits,
} from '@/api/generated/api'
import { ActionDialog } from '@/components/action-dialog'
import { ChoiceGrid } from '@/components/choice-grid'
import { LabeledField } from '@/components/labeled-field'
import { MoneyInput } from '@/components/money-input'
import { PickOne } from '@/components/pick-one'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { toast } from '@/components/ui/toast'
import { NeedShift } from '@/features/cash/need-shift'
import { CourierCode, codeProblem } from '@/features/couriers/courier-fields'
import { CustomerPick } from '@/features/customers/customer-pick'
import { channelOf, isMarketplace, type SalesChannel } from '@/lib/channels'
import { formatVnd } from '@/lib/format'
import { NOTE_LIMIT, type ReasonChoice, reasonToSend, useReasonChoices } from '@/lib/reasons'
import { roundOff } from '@/lib/rounding'
import { say } from '@/lib/wording'
import { can } from '@/session/rights'
import { useTenant } from '@/session/tenant'
import { byArea, CANCEL_REASONS, heldByOthers, surchargeName, withSurcharge } from './labels'
import { QuantityField } from './quantity-field'

type Base = { store: StoreView; onClose: () => void }

/** Mã sinh một lần cho mỗi lần mở hộp, nên bấm lại sau khi đứt mạng không ghi hai lần. */
const useRequestId = () => useState(() => crypto.randomUUID())[0]

export function CancelDialog({ store, line, onClose }: Base & { line: OrderLineView }) {
  const id = useRequestId()
  const [quantity, setQuantity] = useState(String(line.quantity))
  const [reason, setReason] = useState<ReasonChoice<CancelItemRequestReason> | ''>('')
  const reasons = useReasonChoices('CANCEL', CANCEL_REASONS)
  const [note, setNote] = useState('')
  const amount = Number(quantity)
  return (
    <ActionDialog
      title={`Xin hủy ${line.name}`}
      description={
        line.goods
          ? line.status === 'SERVED'
            ? 'Quản lý duyệt. Hàng khách đã nhận được ghi là hao hụt.'
            : 'Quản lý duyệt thì hàng ra khỏi bill và về kho.'
          : line.status === 'SENT'
            ? say('Bếp xác nhận chưa nấu, hoặc quản lý duyệt, thì món mới ra khỏi bill.')
            : say('Bếp đã nấu nên phải có quản lý duyệt. Món đã nấu được ghi là hao hụt.')
      }
      submitLabel={amount ? say(`Xin hủy ${amount} phần`) : 'Xin hủy'}
      onClose={onClose}
      onSubmit={async () => {
        if (!Number.isInteger(amount) || amount < 1 || amount > line.quantity) {
          return say(`Số phần từ 1 tới ${line.quantity}`)
        }
        if (!reason) return 'Chọn lý do'
        if (reason === 'OTHER' && !note.trim()) return 'Ghi rõ lý do'
        await putCancelRequest(store.id, line.id, id, {
          quantity: amount,
          ...reasonToSend(reason, note),
        })
        return undefined
      }}
    >
      {line.quantity > 1 && (
        <QuantityField
          label={say('Số phần hủy')}
          max={line.quantity}
          value={quantity}
          onChange={setQuantity}
        />
      )}
      <ChoiceGrid legend="Lý do" options={reasons} value={reason} onChange={setReason} />
      <LabeledField
        label="Ghi chú"
        hint={reason === 'OTHER' ? 'Bắt buộc với lý do khác' : undefined}
      >
        {(c) => (
          <Input
            placeholder={say('Ví dụ: khách đổi món')}
            {...c}
            value={note}
            maxLength={NOTE_LIMIT}
            onChange={(e) => setNote(e.target.value)}
          />
        )}
      </LabeledField>
    </ActionDialog>
  )
}

export function MoveDialog(props: Base & { sessionId: string; from: string }) {
  const { store, sessionId, from, onClose } = props
  const floor = useGetFloor(store.id)
  const [tableId, setTableId] = useState('')
  const free = floor.data?.filter((t) => !t.sessionId) ?? []
  return (
    <ActionDialog
      title={`Chuyển khách khỏi ${from}`}
      description={say('Mọi món đi theo khách. Bếp thấy tên bàn mới ngay.')}
      submitLabel={`Chuyển sang ${free.find((t) => t.id === tableId)?.name ?? 'bàn khác'}`}
      onClose={onClose}
      onSubmit={async () => {
        if (!tableId) return 'Chọn bàn trống'
        await putSessionTable(store.id, sessionId, { tableId })
        return undefined
      }}
    >
      {floor.data && free.length === 0 && <p>Không còn bàn nào trống.</p>}
      {free.length > 0 && (
        <div className="-m-1 grid max-h-[45dvh] gap-4 overflow-y-auto p-1">
          {byArea(free).map(([area, tables]) => (
            <ChoiceGrid
              key={area}
              legend={area}
              options={tables.map((t) => ({ value: t.id, label: withSurcharge(t) }))}
              value={tableId}
              onChange={setTableId}
            />
          ))}
        </div>
      )}
    </ActionDialog>
  )
}

/** Các mức tiền khách hay đưa: đủ, rồi làm tròn lên theo tờ tiền. */
export function likelyCash(due: number): number[] {
  const rounded = [50_000, 100_000, 200_000, 500_000].map((note) => Math.ceil(due / note) * note)
  return [...new Set([due, ...rounded])].sort((a, b) => a - b).slice(0, 4)
}

export function PayDialog({
  store,
  order,
  onClose,
  onPaid,
}: Base & {
  order: OrderView
  /** Khách trả tại chỗ xong. Sàn hay đơn vị giao thu hộ thì hàng còn phải đi tiếp. */
  onPaid?: (() => void) | undefined
}) {
  const tenant = useTenant()
  const id = useRequestId()
  const market = isMarketplace(order.channel)
  const channel = channelOf(order.channel).label
  const shift = useGetMyShift(store.id)
  // Chụp số còn thiếu lúc mở hộp, để màn hình tự tải lại không đổi số đang nhập.
  const [due] = useState(order.due)
  const [amount, setAmount] = useState<number | null>(due)
  const rounding = useGetCashRounding(store.id)
  // Chỉ lần thu trả hết mới bớt lẻ, nên một bill chỉ bớt một lần.
  const off = amount === due ? roundOff(due, rounding.data?.unit ?? 0) : 0
  const cash = (amount ?? 0) - off
  // Chưa gõ thì coi như khách đưa vừa đủ.
  const [given, setGiven] = useState<number | null>()
  const tendered = given === undefined ? cash : given
  const change = (tendered ?? 0) - cash
  const [way, setWay] = useState<'CASH' | 'CREDIT' | 'CHANNEL' | 'DEPOSIT' | 'COURIER'>(
    market ? 'CHANNEL' : 'CASH',
  )
  const [customer, setCustomer] = useState<CustomerMatch | null>(null)
  const deposits = useListDeposits(store.id, {
    query: { enabled: !market && can(tenant, 'DEPOSIT') },
  })
  const usable = deposits.data?.filter((d) => d.left > 0) ?? []
  // Đơn tại bàn không có gì để gửi đi.
  const ships = !market && order.kind !== 'DINE_IN'
  const couriers = useListCouriers({ query: { enabled: ships } })
  const carriers = couriers.data?.filter((c) => c.active) ?? []
  const [courierId, setCourierId] = useState('')
  const [code, setCode] = useState('')
  const [depositId, setDepositId] = useState('')
  const deposit = usable.find((d) => d.id === depositId)
  const taken = Math.min(due, deposit?.left ?? 0)

  if (shift.data && !shift.data.shift) return <NeedShift store={store} onClose={onClose} />
  const ways = (
    <ChoiceGrid
      legend="Khách trả bằng"
      options={[
        ...(market
          ? [{ value: 'CHANNEL' as const, label: `${channel} thu hộ`, icon: HandCoins }]
          : []),
        { value: 'CASH', label: 'Tiền mặt', icon: Banknote },
        ...(market || !can(tenant, 'CREDIT')
          ? []
          : [{ value: 'CREDIT' as const, label: 'Ghi nợ', icon: NotebookPen }]),
        ...(usable.length > 0
          ? [{ value: 'DEPOSIT' as const, label: 'Trừ cọc', icon: PiggyBank }]
          : []),
        ...(ships && carriers.length > 0
          ? [{ value: 'COURIER' as const, label: 'Giao hàng thu hộ', icon: Truck }]
          : []),
      ]}
      value={way}
      onChange={setWay}
    />
  )
  if (way === 'CHANNEL') {
    return (
      <ActionDialog
        title={`Thu ${order.label}`}
        description={`${channel} giữ tiền của khách và trả sau. Khi sàn trả thì đối soát ở Kênh bán.`}
        submitLabel={`${channel} thu hộ ${formatVnd(due)}`}
        onClose={onClose}
        onSubmit={async () => {
          await putChannelPayment(store.id, order.id, id, { amount: due })
          toast.add({ type: 'success', title: `Đã ghi ${channel} thu hộ ${formatVnd(due)}` })
          return undefined
        }}
      >
        {ways}
      </ActionDialog>
    )
  }
  if (way === 'COURIER') {
    const courier = carriers.find((c) => c.id === courierId)
    return (
      <ActionDialog
        title={`Thu ${order.label}`}
        description="Két không nhận tiền. Đơn vị giao hàng nợ tới khi đối soát ở Kênh bán."
        submitLabel={`Ghi thu hộ ${formatVnd(due)}`}
        onClose={onClose}
        onSubmit={async () => {
          if (!courier) return 'Chọn đơn vị giao hàng'
          const wrong = codeProblem(code)
          if (wrong) return wrong
          await putCourierPayment(store.id, order.id, id, {
            courierId,
            courierCode: code.trim() || null,
            amount: due,
          })
          toast.add({ type: 'success', title: `Đã ghi ${courier.name} thu hộ ${formatVnd(due)}` })
          return undefined
        }}
      >
        {ways}
        <LabeledField label="Đơn vị giao hàng" required>
          {(c) => (
            <PickOne
              {...c}
              placeholder="Chọn đơn vị"
              value={courierId}
              onChange={setCourierId}
              options={carriers.map((x) => ({ value: x.id, label: x.name }))}
            />
          )}
        </LabeledField>
        <CourierCode value={code} onChange={setCode} />
      </ActionDialog>
    )
  }
  if (way === 'DEPOSIT') {
    return (
      <ActionDialog
        title={`Thu ${order.label}`}
        submitLabel={taken ? `Trừ cọc ${formatVnd(taken)}` : 'Trừ cọc'}
        onClose={onClose}
        onDone={onPaid}
        onSubmit={async () => {
          if (!deposit) return 'Chọn khoản cọc'
          await putDepositUse(store.id, deposit.id, id, { orderId: order.id, amount: taken })
          toast.add({
            type: 'success',
            title: `Đã trừ cọc ${formatVnd(taken)}`,
            ...(taken < due && { description: `Khách trả thêm ${formatVnd(due - taken)}` }),
          })
          return undefined
        }}
      >
        {ways}
        <LabeledField
          label="Cọc của"
          required
          hint={
            deposit &&
            (taken < due
              ? `Khách trả thêm ${formatVnd(due - taken)}`
              : deposit.left > due
                ? `Còn giữ ${formatVnd(deposit.left - due)} sau khi trừ`
                : undefined)
          }
        >
          {(c) => (
            <PickOne
              {...c}
              placeholder="Chọn khách đã cọc"
              value={depositId}
              onChange={setDepositId}
              options={usable.map((d) => ({
                value: d.id,
                label: `${d.guestName}, ${formatVnd(d.left)}`,
              }))}
            />
          )}
        </LabeledField>
      </ActionDialog>
    )
  }
  if (way === 'CREDIT') {
    return (
      <ActionDialog
        title={`Thu ${order.label}`}
        submitLabel={`Ghi nợ ${formatVnd(amount ?? 0)}`}
        onClose={onClose}
        onDone={onPaid}
        onSubmit={async () => {
          if (!customer) return 'Chọn khách ghi nợ'
          if (!amount) return 'Nhập số tiền ghi nợ'
          if (amount > due) return `Chỉ còn thiếu ${formatVnd(due)}`
          if (amount > customer.creditLeft) {
            return `${customer.name} chỉ được nợ thêm ${formatVnd(customer.creditLeft)}`
          }
          await putCredit(store.id, order.id, id, { customerId: customer.id, amount })
          toast.add({ type: 'success', title: `Đã ghi nợ ${formatVnd(amount)}` })
          return undefined
        }}
      >
        {ways}
        <CustomerPick figure="creditLeft" value={customer} onChange={setCustomer} />
        <LabeledField label="Số tiền ghi nợ">
          {(c) => <MoneyInput {...c} value={amount} onChange={setAmount} />}
        </LabeledField>
      </ActionDialog>
    )
  }
  return (
    <ActionDialog
      title={`Thu ${order.label}`}
      submitLabel={`Đã nhận ${formatVnd(cash)} tiền mặt`}
      onClose={onClose}
      onDone={onPaid}
      onSubmit={async () => {
        if (!amount) return 'Nhập số tiền thu'
        if (amount > due) return `Chỉ còn thiếu ${formatVnd(due)}`
        if (tendered === null || tendered < cash) return 'Khách đưa chưa đủ'
        await putPayment(store.id, order.id, id, { amount, roundedOff: off, tendered })
        // Hộp đã đóng mà thu ngân còn đang đếm tiền thối, nên giữ con số thêm một lúc.
        toast.add({
          type: 'success',
          title: `Đã thu ${formatVnd(cash)}`,
          ...(change > 0 && { description: `Thối lại ${formatVnd(change)}`, timeout: 15_000 }),
        })
        return undefined
      }}
    >
      {ways}
      <LabeledField
        label="Số tiền thu"
        hint={
          off > 0
            ? `Bớt lẻ ${formatVnd(off)}, khách trả ${formatVnd(cash)}`
            : 'Khách trả nhiều người thì thu từng phần'
        }
      >
        {(c) => (
          <MoneyInput
            {...c}
            value={amount}
            onChange={(v) => {
              setAmount(v)
              setGiven(undefined)
            }}
          />
        )}
      </LabeledField>
      <LabeledField label="Khách đưa">
        {(c) => (
          <MoneyInput placeholder="Tiền khách đưa" {...c} value={tendered} onChange={setGiven} />
        )}
      </LabeledField>
      <div className="grid grid-cols-2 gap-2">
        {likelyCash(cash).map((note) => (
          <Button
            key={note}
            type="button"
            size="lg"
            variant="outline"
            className="aria-pressed:border-primary aria-pressed:bg-tint aria-pressed:text-tint-ink"
            aria-pressed={tendered === note}
            onClick={() => setGiven(note)}
          >
            {formatVnd(note)}
          </Button>
        ))}
      </div>
      <p
        className="flex flex-wrap items-baseline justify-between gap-x-3 rounded-lg bg-tint px-3 py-2 text-sm text-tint-ink"
        role="status"
      >
        <span>Thối lại</span>
        <span key={change} className="tick display text-2xl tabular-nums">
          {formatVnd(Math.max(0, change))}
        </span>
      </p>
    </ActionDialog>
  )
}

export function WaiveSurchargeDialog({ store, order, onClose }: Base & { order: OrderView }) {
  const [reason, setReason] = useState('')
  return (
    <ActionDialog
      title={`Bỏ ${surchargeName(order).toLowerCase()} ${order.label}`}
      submitLabel={`Bỏ ${formatVnd(order.surcharge)}`}
      onClose={onClose}
      onSubmit={async () => {
        if (!reason.trim()) return 'Nhập lý do'
        await putSurchargeWaived(store.id, order.id, { reason })
        return undefined
      }}
    >
      <LabeledField label="Lý do" required>
        {(c) => (
          <Input
            placeholder="Ví dụ: khách quen, mai trả"
            {...c}
            value={reason}
            maxLength={200}
            onChange={(e) => setReason(e.target.value)}
          />
        )}
      </LabeledField>
    </ActionDialog>
  )
}

export function RefundDialog(
  props: Base & {
    payment: PaymentView
    channel: SalesChannel
    /** Đơn đã đóng: có hàng mang về thì phải lập phiếu trả hàng. */
    closed: boolean
  },
) {
  const { store, payment, closed, onClose } = props
  const id = useRequestId()
  const taken = payment.refunds
    .filter((r) => r.status !== 'REJECTED')
    .reduce((sum, r) => sum + r.amount, 0)
  const [left] = useState(payment.amount - taken)
  const [cashLeft] = useState(
    left -
      payment.roundedOff +
      payment.refunds
        .filter((r) => r.status !== 'REJECTED')
        .reduce((sum, r) => sum + r.roundedOff, 0),
  )
  const [amount, setAmount] = useState<number | null>(left)
  const [reason, setReason] = useState('')
  const onCredit = payment.method === 'CREDIT'
  const held = heldByOthers(payment.method)
  const back = held ? (amount ?? 0) : Math.min(amount ?? 0, cashLeft)
  return (
    <ActionDialog
      title={
        held ? 'Xin hoàn khoản thu hộ' : onCredit ? 'Xin hoàn khoản ghi nợ' : 'Xin hoàn tiền mặt'
      }
      description={
        closed
          ? 'Chỉ dùng khi khách không trả hàng. Có hàng mang về thì bấm Đổi, trả hàng.'
          : held
            ? `Duyệt xong thì trừ vào tiền ${payment.courier ?? channelOf(props.channel).label} còn nợ. Không đưa tiền mặt cho khách.`
            : onCredit
              ? `Duyệt xong thì trừ vào nợ của ${payment.customer ?? 'khách'}, dư mới đưa tiền mặt.`
              : 'Quản lý duyệt xong thì mới đưa tiền cho khách, lấy từ ngăn tiền ca của bạn.'
      }
      submitLabel={`Xin hoàn ${formatVnd(back)}`}
      onClose={onClose}
      onSubmit={async () => {
        if (!amount) return 'Nhập số tiền hoàn'
        if (amount > left) return `Hoàn nhiều nhất ${formatVnd(left)}`
        if (!reason.trim()) return 'Nhập lý do'
        await putRefund(store.id, payment.id, id, { amount, reason })
        return undefined
      }}
    >
      <LabeledField
        label="Số tiền hoàn"
        hint={
          back < (amount ?? 0)
            ? `Đưa khách ${formatVnd(back)}, vì lúc thu đã bớt phần lẻ`
            : undefined
        }
      >
        {(c) => <MoneyInput {...c} value={amount} onChange={setAmount} />}
      </LabeledField>
      <LabeledField label="Lý do" required>
        {(c) => (
          <Input
            placeholder={say('Ví dụ: món bị nguội')}
            {...c}
            value={reason}
            maxLength={200}
            onChange={(e) => setReason(e.target.value)}
          />
        )}
      </LabeledField>
    </ActionDialog>
  )
}
