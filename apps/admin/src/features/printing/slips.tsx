import type {
  MovementView,
  OrderView,
  PaymentView,
  QuoteView,
  ReturnView,
  ShiftView,
  StockDocumentView,
  StockTransferView,
  TrackedItem,
  WebOrderView,
} from '@/api/generated/api'
import { CASH_KIND } from '@/features/cash/approvals-page'
import { shiftRows } from '@/features/cash/shift-result'
import { CONDITIONS, RETURN_REASONS } from '@/features/returns/labels'
import { balance } from '@/features/returns/return-lines'
import { discountName, surchargeName } from '@/features/selling/labels'
import { QrCode } from '@/features/selling/qr-code'
import { documentTitle } from '@/features/stock/documents'
import { channelOf } from '@/lib/channels'
import { formatDateTime, formatDay, formatDigits, formatTime, formatVnd } from '@/lib/format'
import { pointsText } from '@/lib/points'
import { formatQuantity } from '@/lib/quantity'
import { say } from '@/lib/wording'
import type { Values } from './layout'
import { SlipBlock, SlipLayout, SlipRow, SlipSigns, SlipTitle } from './slip'

/** Mọi số tiền dưới đây do máy chủ tính; ở đây chỉ trình bày (docs/specs/PRN-1, quy tắc 8). */

const sold = (order: OrderView) => order.lines.filter((l) => l.status !== 'VOIDED')

/** Món theo vé không tính tiền thì gộp một dòng; món có tùy chọn tính tiền vẫn in riêng. */
const inTicket = (l: OrderView['lines'][number]) => l.listPrice != null && l.amount === 0

function OrderFacts({ order }: { order: OrderView }) {
  return (
    <>
      <p>
        {order.label}, đơn số {order.number}
      </p>
      <p>{formatDateTime(order.openedAt)}</p>
      {order.priceGroup && <p>Tính theo giá {order.priceGroup}</p>}
    </>
  )
}

function Goods({ order }: { order: OrderView }) {
  const lines = sold(order)
  const free = lines.filter(inTicket).reduce((sum, l) => sum + l.quantity, 0)
  return (
    <SlipBlock>
      {lines
        .filter((l) => !inTicket(l))
        .map((l) => (
          <SlipRow
            key={l.id}
            label={
              <>
                {l.quantity}× {l.name}
                {l.giftId && ' (tặng)'}
                {l.options.length > 0 && <span className="slip-small">{l.options.join(', ')}</span>}
                {(l.quantity > 1 || order.priceGroup) && (
                  <span className="slip-small">{formatVnd(l.rate ?? l.unitPrice)}</span>
                )}
              </>
            }
          >
            {formatVnd(l.amount)}
          </SlipRow>
        ))}
      {free > 0 && <SlipRow label={say(`Món theo vé: ${free} phần`)}>{formatVnd(0)}</SlipRow>}
    </SlipBlock>
  )
}

function Sums({ order }: { order: OrderView }) {
  const discounts = order.discounts.filter((d) => !d.pending)
  const extra =
    discounts.length > 0 || order.serviceFee > 0 || order.surcharge > 0 || order.timeCharge > 0
  return (
    <SlipBlock>
      {extra && <SlipRow label={say('Cộng món')}>{formatVnd(order.subtotal)}</SlipRow>}
      {discounts.map((d) => (
        <SlipRow key={d.id} label={discountName(order, d)}>
          −{formatVnd(d.value)}
        </SlipRow>
      ))}
      {order.serviceFee > 0 && (
        <SlipRow label={`Phí dịch vụ ${order.servicePercent}%`}>
          {formatVnd(order.serviceFee)}
        </SlipRow>
      )}
      {order.surcharge > 0 && (
        <SlipRow label={surchargeName(order)}>{formatVnd(order.surcharge)}</SlipRow>
      )}
      {order.timeCharge > 0 && <SlipRow label="Tiền giờ">{formatVnd(order.timeCharge)}</SlipRow>}
      <SlipRow label="Tổng" strong>
        {formatVnd(order.total)}
      </SlipRow>
    </SlipBlock>
  )
}

const NOT_INVOICE = 'Không phải hóa đơn'

/** Khách tự điền thông tin xuất hóa đơn (docs/specs/EIN-1). */
export type InvoiceLink = { url: string; hours: number }

function InvoiceQr({ url, hours }: InvoiceLink) {
  return (
    <div className="slip-block slip-qr">
      <QrCode text={url} label="Mã điền thông tin hóa đơn" />
      <p>
        <strong className="slip-strong">Cần hóa đơn?</strong> Quét mã, điền trong {hours} giờ sau
        khi trả tiền. Trang đúng: {new URL(url).host}
      </p>
    </div>
  )
}

/** Khách của bill. Không tích điểm thì chỉ có tên. */
export type SlipMember = {
  name: string
  line?: string | undefined
  points?: number
  earned?: number
}

const orderValues = (order: OrderView): Values => ({
  'order.number': String(order.number),
  'order.label': order.label,
  'order.openedAt': formatDateTime(order.openedAt),
  'order.day': formatDay(order.businessDate),
  'order.total': formatVnd(order.total),
  'order.paid': formatVnd(order.paid),
  'order.due': formatVnd(order.due),
})
const memberValues = (member?: SlipMember): Values => ({
  'customer.name': member?.name,
  'customer.points': member?.points === undefined ? null : pointsText(member.points),
  'customer.earned': member?.earned === undefined ? null : pointsText(member.earned),
})

type BillProps = {
  order: OrderView
  member?: SlipMember | undefined
  invoice?: InvoiceLink | undefined
}

export function BillSlip({ order, member, invoice }: BillProps) {
  return (
    <SlipLayout
      values={{ ...orderValues(order), ...memberValues(member) }}
      blocks={{
        TITLE: (
          <SlipTitle detail={<OrderFacts order={order} />}>
            PHIẾU TẠM TÍNH, KHÔNG PHẢI HÓA ĐƠN
          </SlipTitle>
        ),
        GOODS: <Goods order={order} />,
        SUMS: <Sums order={order} />,
        CUSTOMER: member?.line && <p>{member.line}</p>,
        INVOICE_QR: invoice && <InvoiceQr {...invoice} />,
      }}
      paid={(customer) => (
        <SlipBlock>
          {order.paid > 0 && (
            <>
              <SlipRow label="Đã thu">{formatVnd(order.paid)}</SlipRow>
              <SlipRow label="Còn phải trả" strong>
                {formatVnd(order.due)}
              </SlipRow>
            </>
          )}
          <p className="slip-mark">Chưa thanh toán</p>
          {customer}
        </SlipBlock>
      )}
    />
  )
}

type ReceiptProps = {
  order: OrderView
  member?: SlipMember | undefined
  /** Phục vụ không xem được từng khoản thu; phiếu vẫn có tổng đã thu. */
  payments?: PaymentView[] | undefined
  machines?: TrackedItem[] | undefined
  invoice?: InvoiceLink | undefined
}

export function ReceiptSlip(props: ReceiptProps) {
  const { order, member, payments = [], machines = [], invoice } = props
  return (
    <SlipLayout
      values={{ ...orderValues(order), ...memberValues(member) }}
      blocks={{
        TITLE: <SlipTitle detail={<OrderFacts order={order} />}>PHIẾU THANH TOÁN</SlipTitle>,
        GOODS: <Goods order={order} />,
        SUMS: <Sums order={order} />,
        CUSTOMER: member?.line && <p>{member.line}</p>,
        INVOICE_QR: invoice && <InvoiceQr {...invoice} />,
      }}
      paid={(customer, named) => (
        <>
          <SlipBlock>
            {payments.map((p) => (
              <Paid key={p.id} payment={p} order={order} named={named} />
            ))}
            <SlipRow label="Đã thu" strong>
              {formatVnd(order.paid)}
            </SlipRow>
            {order.refunded > 0 && <SlipRow label="Đã hoàn">{formatVnd(order.refunded)}</SlipRow>}
          </SlipBlock>
          {machines.length > 0 && <Machines machines={machines} />}
          <SlipBlock>
            {customer}
            <p className="slip-small">{NOT_INVOICE}</p>
          </SlipBlock>
        </>
      )}
    />
  )
}

function Machines({ machines }: { machines: TrackedItem[] }) {
  return (
    <SlipBlock>
      <p className="slip-strong">Serial và bảo hành</p>
      {machines.map((m) => (
        <div key={m.itemId}>
          <p>{m.name}</p>
          {m.serials.map((s) => (
            <SlipRow key={s.id} label={s.serial}>
              {s.validUntil ? `tới hết ${formatDay(s.validUntil)}` : 'không bảo hành'}
            </SlipRow>
          ))}
        </div>
      ))}
    </SlipBlock>
  )
}

function Paid(props: { payment: PaymentView; order: OrderView; named: boolean }) {
  const { payment: p, order, named } = props
  const label =
    p.method === 'DEPOSIT'
      ? 'Trừ cọc'
      : p.method === 'CREDIT'
        ? `Ghi nợ${named && p.customer ? ` ${p.customer}` : ''}`
        : p.method === 'COURIER' || p.method === 'CHANNEL'
          ? `${p.courier ?? channelOf(order.channel).label} thu hộ`
          : p.fromReturn
            ? 'Trừ tiền hàng trả'
            : 'Tiền mặt'
  return (
    <>
      <SlipRow label={label}>{formatVnd(p.amount)}</SlipRow>
      {p.roundedOff > 0 && <SlipRow label="Bớt lẻ">{formatVnd(p.roundedOff)}</SlipRow>}
      {p.change > 0 && (
        <SlipRow label={`Khách đưa ${formatVnd(p.tendered)}, trả lại`}>
          {formatVnd(p.change)}
        </SlipRow>
      )}
    </>
  )
}

export type KitchenItem = {
  id: string
  name: string
  options: string[]
  quantity: number
  note?: string | null
}

type KitchenProps = {
  label: string
  sentAt: string
  station?: string | undefined
  lines: KitchenItem[]
}

/** Người nấu đọc từ xa: chữ lớn, không có giá, ghi chú không cắt. */
export function KitchenSlip({ label, sentAt, station, lines }: KitchenProps) {
  return (
    <>
      <SlipTitle detail={<p>Gọi lúc {formatTime(sentAt)}</p>}>
        {label}
        {station && <span className="slip-station">{station}</span>}
      </SlipTitle>
      <ul className="slip-kitchen">
        {lines.map((l) => (
          <li key={l.id}>
            <span>{l.quantity}×</span>
            <span>
              {l.name}
              {l.options.length > 0 && <span className="slip-options">{l.options.join(', ')}</span>}
              {l.note && <strong className="slip-note">{l.note}</strong>}
            </span>
          </li>
        ))}
      </ul>
    </>
  )
}

/** `web`: đơn khách đặt qua trang bán hàng mới có người nhận; đơn khác ghi tay. */
export function DeliverySlip({ order, web }: { order: OrderView; web?: WebOrderView | undefined }) {
  return (
    <SlipLayout
      values={{
        ...orderValues(order),
        'delivery.recipient': web?.guestName,
        'delivery.dueAt': web?.dueAt && formatDateTime(web.dueAt),
        'delivery.driver': web?.courier ?? web?.driverName,
      }}
      blocks={{
        TITLE: <SlipTitle detail={<OrderFacts order={order} />}>PHIẾU GIAO HÀNG</SlipTitle>,
        RECIPIENT: <Recipient web={web} />,
        GOODS: <Goods order={order} />,
        SUMS: <Sums order={order} />,
        SIGNS: <SlipSigns names={['Người giao', 'Người nhận']} />,
      }}
      paid={() => (
        <SlipBlock>
          {order.paid > 0 && <SlipRow label="Đã thu">{formatVnd(order.paid)}</SlipRow>}
          {order.due > 0 ? (
            <SlipRow label="Thu của khách" strong>
              {formatVnd(order.due)}
            </SlipRow>
          ) : (
            <p className="slip-mark">Đã thanh toán, không thu thêm</p>
          )}
          <p className="slip-small">{NOT_INVOICE}</p>
        </SlipBlock>
      )}
    />
  )
}

function Recipient({ web }: { web: WebOrderView | undefined }) {
  return (
    <SlipBlock>
      {web ? (
        <>
          {web.guestName && <p className="slip-strong">{web.guestName}</p>}
          <p className="slip-strong">{web.phone}</p>
          {web.address && <p>{web.address}</p>}
          {web.addressDetail && <p>{web.addressDetail}</p>}
          {web.dueAt && <p>Hẹn giao {formatDateTime(web.dueAt)}</p>}
          {web.note && <p className="slip-strong">{web.note}</p>}
          {(web.courier || web.driverName) && (
            <p>
              Người giao: {web.courier ?? web.driverName}
              {web.courierCode && `, mã ${web.courierCode}`}
            </p>
          )}
        </>
      ) : (
        <>
          <p className="slip-line">Người nhận</p>
          <p className="slip-line">Địa chỉ</p>
        </>
      )}
    </SlipBlock>
  )
}

export function ReturnSlip({ returned: r, held }: { returned: ReturnView; held: boolean }) {
  const rest = balance(r, held)
  const reason = r.reason === 'OTHER' && r.note ? r.note : RETURN_REASONS[r.reason]
  return (
    <>
      <SlipTitle
        detail={
          <>
            <p>Của {r.orderLabel}</p>
            <p>{formatDateTime(r.requestedAt)}</p>
          </>
        }
      >
        {r.exchange ? 'PHIẾU ĐỔI HÀNG' : 'PHIẾU TRẢ HÀNG'}
      </SlipTitle>
      {r.status === 'PENDING' && <p className="slip-mark">Chờ duyệt</p>}
      <SlipBlock>
        {r.lines.map((l, i) => (
          <SlipRow
            key={i}
            label={
              <>
                {l.quantity}× {l.name}
                {l.options.length > 0 && ` (${l.options.join(', ')})`}
                <span className="slip-small">
                  {CONDITIONS.find((c) => c.value === l.condition)?.label}
                </span>
              </>
            }
          >
            {formatVnd(l.amount)}
          </SlipRow>
        ))}
        <SlipRow label="Tiền hàng trả" strong>
          {formatVnd(r.amount)}
        </SlipRow>
      </SlipBlock>
      {r.exchange && (
        <SlipBlock>
          <p className="slip-strong">Đổi lấy</p>
          {r.exchange.lines.map((l, i) => (
            <p key={i}>
              {l.quantity}× {l.name}
            </p>
          ))}
          <SlipRow label="Tiền hàng mới">{formatVnd(r.exchange.total)}</SlipRow>
        </SlipBlock>
      )}
      <SlipBlock>
        <SlipRow label={rest.label} strong>
          {formatVnd(rest.amount)}
        </SlipRow>
        {r.toDebt > 0 && r.toCustomer > 0 && (
          <SlipRow label={held ? 'Đã trừ tiền thu hộ' : 'Đã trừ nợ'}>{formatVnd(r.toDebt)}</SlipRow>
        )}
        <p>Lý do: {reason}</p>
        <p>Người lập: {r.requestedBy}</p>
      </SlipBlock>
      <SlipSigns names={['Khách hàng', 'Người lập']} />
    </>
  )
}

export function CashSlip({ movement: m, shift }: { movement: MovementView; shift: ShiftView }) {
  const incoming = m.kind === 'PAY_IN' || m.kind === 'DEBT_PAID' || m.kind === 'DEPOSIT_IN'
  return (
    <>
      <SlipTitle detail={<p>{formatDateTime(m.createdAt)}</p>}>
        {incoming ? 'PHIẾU THU' : 'PHIẾU CHI'}
      </SlipTitle>
      {m.status === 'PENDING' && !m.allowed && <p className="slip-mark">Chờ duyệt</p>}
      <SlipBlock>
        <SlipRow label={CASH_KIND[m.kind]} strong>
          {formatVnd(m.amount)}
        </SlipRow>
        {m.customer && <p>Khách: {m.customer}</p>}
        {m.reason && <p>Nội dung: {m.reason}</p>}
        <p>
          {shift.drawerName}, {shift.cashier}
        </p>
      </SlipBlock>
      <SlipSigns names={[incoming ? 'Người nộp' : 'Người nhận', 'Người giữ tiền']} />
    </>
  )
}

export function ShiftSlip({ shift }: { shift: ShiftView }) {
  const { result: r } = shift
  if (!r) return null
  return (
    <>
      <SlipTitle
        detail={
          <>
            <p>
              {shift.drawerName}, {shift.cashier}
            </p>
            <p>
              {formatDateTime(shift.openedAt)}
              {shift.closedAt && ` tới ${formatDateTime(shift.closedAt)}`}
            </p>
          </>
        }
      >
        PHIẾU ĐÓNG CA
      </SlipTitle>
      <SlipBlock>
        {shiftRows(shift).map(([label, amount]) => (
          <SlipRow key={label} label={label}>
            {formatVnd(amount)}
          </SlipRow>
        ))}
      </SlipBlock>
      <SlipBlock>
        <SlipRow label="Phải có">{formatVnd(r.expected)}</SlipRow>
        <SlipRow label="Đếm được">{formatVnd(r.counted)}</SlipRow>
        <SlipRow label={r.difference === 0 ? 'Khớp' : r.difference < 0 ? 'Thiếu' : 'Thừa'} strong>
          {formatVnd(Math.abs(r.difference))}
        </SlipRow>
        {shift.closeNote && <p>Ghi chú: {shift.closeNote}</p>}
      </SlipBlock>
      <SlipSigns names={['Người giao', 'Người nhận']} />
    </>
  )
}

type StockLine = { id: string; name: string; quantity: string; book?: string; amount?: string }

function StockTable({ lines }: { lines: StockLine[] }) {
  const booked = lines.some((l) => l.book)
  const priced = lines.some((l) => l.amount)
  return (
    <table className="slip-table">
      <thead>
        <tr>
          <th scope="col">Hàng</th>
          {booked && <th scope="col">Sổ</th>}
          <th scope="col">{booked ? 'Đếm' : 'Số lượng'}</th>
          {priced && <th scope="col">Tiền</th>}
        </tr>
      </thead>
      <tbody>
        {lines.map((l) => (
          <tr key={l.id}>
            <td>{l.name}</td>
            {booked && <td>{l.book}</td>}
            <td>{l.quantity}</td>
            {priced && <td>{l.amount}</td>}
          </tr>
        ))}
      </tbody>
    </table>
  )
}

export function StockSlip({ document: d }: { document: StockDocumentView }) {
  return (
    <>
      <SlipTitle detail={<p>{formatDateTime(d.createdAt)}</p>}>
        PHIẾU {documentTitle(d).toLocaleUpperCase('vi')}
      </SlipTitle>
      {d.status === 'PENDING' && <p className="slip-mark">Chờ duyệt</p>}
      {d.supplier && <p>Nhà cung cấp: {d.supplier}</p>}
      <StockTable
        lines={d.lines.map((l) => ({
          id: l.stockItemId,
          name: l.name,
          quantity: formatQuantity(l.quantity, l.unit),
          ...(l.book != null && { book: formatQuantity(l.book, l.unit) }),
          ...(l.amount != null && { amount: formatVnd(l.amount) }),
        }))}
      />
      {d.total != null && (
        <SlipRow label="Tổng" strong>
          {formatVnd(d.total)}
        </SlipRow>
      )}
      {d.note && <p>Ghi chú: {d.note}</p>}
      <p>Người lập: {d.createdBy}</p>
      {d.decidedBy && <p>Người duyệt: {d.decidedBy}</p>}
      <SlipSigns names={['Người giao', 'Người nhận']} />
    </>
  )
}

export function TransferSlip({ transfer: t }: { transfer: StockTransferView }) {
  return (
    <>
      <SlipTitle detail={<p>{formatDateTime(t.sentAt)}</p>}>PHIẾU CHUYỂN KHO</SlipTitle>
      {t.status === 'CANCELLED' && <p className="slip-mark">Đã hủy</p>}
      <p>Từ: {t.fromStore}</p>
      <p>Đến: {t.toStore}</p>
      <StockTable
        lines={t.lines.map((l) => ({
          id: l.stockItemId,
          name: l.name,
          // Kho nhận chưa đếm thì không được thấy số gửi, để trống mà ghi tay.
          quantity: l.sent != null ? formatQuantity(l.sent, l.unit) : '',
        }))}
      />
      {t.note && <p>Ghi chú: {t.note}</p>}
      <p>Người gửi: {t.sentBy}</p>
      {t.status === 'RECEIVED' && t.closedBy && <p>Người nhận: {t.closedBy}</p>}
      <SlipSigns names={['Người gửi', 'Người nhận']} />
    </>
  )
}

export function QuoteSlip({ quote: q }: { quote: QuoteView }) {
  return (
    <SlipLayout
      values={{
        'quote.number': String(q.number),
        'quote.title': q.title,
        'quote.customer': q.customerName,
        'quote.total': formatVnd(q.total),
        'quote.validUntil': formatDay(q.validUntil),
      }}
      blocks={{
        TITLE: (
          <SlipTitle
            detail={
              <>
                <p>{q.title}</p>
                <p>{formatDateTime(q.createdAt)}</p>
              </>
            }
          >
            BÁO GIÁ SỐ {q.number}
          </SlipTitle>
        ),
        CUSTOMER: q.customerName && <p>Khách: {q.customerName}</p>,
        GOODS: (
          <table className="slip-table">
            <thead>
              <tr>
                <th scope="col">Hàng</th>
                <th scope="col">SL</th>
                <th scope="col">Đơn giá</th>
                <th scope="col">Thành tiền</th>
              </tr>
            </thead>
            <tbody>
              {q.lines.map((l) => (
                <tr key={l.itemId}>
                  <td>{l.name}</td>
                  <td>{formatDigits(l.quantity)}</td>
                  <td>{formatVnd(l.price)}</td>
                  <td>{formatVnd(l.price * l.quantity)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ),
        SUMS: (
          <>
            <SlipRow label="Tổng" strong>
              {formatVnd(q.total)}
            </SlipRow>
            {q.note && <p>{q.note}</p>}
          </>
        ),
        VALID_UNTIL: (
          <>
            <p>Giữ giá đến hết ngày {formatDay(q.validUntil)}.</p>
            <p className="slip-small slip-printed">{NOT_INVOICE}</p>
          </>
        ),
      }}
    />
  )
}
