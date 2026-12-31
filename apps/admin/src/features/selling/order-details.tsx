import { useRouteContext } from '@tanstack/react-router'
import {
  Banknote,
  CircleCheck,
  CircleX,
  Clock,
  FileCheck,
  Gift,
  HandCoins,
  HandPlatter,
  Hourglass,
  type LucideIcon,
  NotebookPen,
  Percent,
  PiggyBank,
  Printer,
  Repeat2,
  Ticket,
  Truck,
  UserPlus,
  X,
} from 'lucide-react'
import { type ReactNode, useState } from 'react'
import {
  type OrderLineView,
  type OrderLineViewStatus,
  type OrderView,
  type PaymentView,
  putCancelApplied,
  putDiscountRemoved,
  type RefundView,
  type StoreView,
  useGetBillMember,
  useGetOrderInvoice,
  useListPayments,
} from '@/api/generated/api'
import { FoodTile, tileKind } from '@/components/food-tile'
import { Meta } from '@/components/meta'
import { MoreMenu } from '@/components/more-menu'
import { StatusPill } from '@/components/status-pill'
import { Button } from '@/components/ui/button'
import { InvoiceAsk } from '@/features/invoices/invoice-ask'
import { OrderInvoiceRow } from '@/features/invoices/invoice-dialog'
import { billSlip, deliverySlip, receiptSlip } from '@/features/printing/order-slips'
import { usePrinting } from '@/features/printing/printing'
import { usePhotosByName } from '@/features/reports/use-menu-items'
import { channelOf, isMarketplace, type SalesChannel } from '@/lib/channels'
import { formatTime, formatVnd } from '@/lib/format'
import { perUnit } from '@/lib/measure'
import { sayReason } from '@/lib/reasons'
import { useAction } from '@/lib/use-action'
import { useClock } from '@/lib/use-clock'
import { can } from '@/session/rights'
import { useRules } from '@/session/rules'
import { useTenant } from '@/session/tenant'
import { BillMember, MemberDialog, VoucherDialog } from './bill-member'
import { DiscountDialog } from './discount-dialog'
import {
  CANCEL_REASONS,
  DISCOUNT_REASONS,
  discountName,
  handlesCash,
  hasWholeDiscount,
  heldByOthers,
  LINE_STATUS,
  LIVE,
  SURCHARGE,
} from './labels'
import { CancelDialog, PayDialog, RefundDialog, WaiveSurchargeDialog } from './order-dialogs'
import { Extras } from './order-taking'

type Props = { store: StoreView; order: OrderView }
type DetailsProps = Props & {
  /** Việc tiếp theo khi đã thu đủ, nằm đúng chỗ nút thu. */
  children?: ReactNode
  /** Vừa tạo đơn xong là thu tiền luôn. */
  startPaying?: boolean
  onPaid?: () => void
}

/** Hàng, tổng, thu tiền. Dùng cho đơn đang mở và để xem lại đơn cũ. */
export function OrderDetails({ store, order, startPaying, onPaid, children }: DetailsProps) {
  const tenant = useTenant()
  const cashier = handlesCash(tenant.role)
  const collects = can(tenant, 'SHIFT')
  const photoOf = usePhotosByName(store)
  const [cancelling, setCancelling] = useState<OrderLineView | null>(null)
  const [paying, setPaying] = useState(
    !!startPaying && collects && order.status === 'OPEN' && order.due > 0,
  )
  const [discounting, setDiscounting] = useState(false)
  const [asking, setAsking] = useState<'member' | 'voucher' | null>(null)
  // Đơn đổi hàng chờ duyệt thì chưa làm gì được với nó.
  const open = order.status === 'OPEN' && !order.awaitingReturn
  // Khách của sàn không tích điểm, không dùng voucher của cửa hàng.
  const ownGuest = !isMarketplace(order.channel)
  const loyalty = useGetBillMember(store.id, order.id, {
    query: { enabled: cashier && ownGuest, ...(open && LIVE) },
  }).data
  const rules = useRules(store.id)
  const empty = order.lines.length === 0 && order.paid === 0
  const collecting = open && collects && order.due > 0

  const printing = usePrinting()
  // Đủ tiền rồi thì khách cần phiếu thanh toán, không phải tạm tính.
  const settled = order.status === 'COMPLETED' || (open && order.paid > 0 && order.due <= 0)
  const printMoney = () =>
    printing.print({
      store,
      kind: settled ? 'RECEIPT' : 'BILL',
      documentId: order.id,
      body: () => (settled ? receiptSlip : billSlip)(tenant, store, order.id),
    })
  const [invoicing, setInvoicing] = useState(false)
  const invoices = can(tenant, 'INVOICE_ASK') && !rules.hidden.includes('SHOW_INVOICES')
  const invoice = useGetOrderInvoice(store.id, order.id, {
    query: { enabled: invoices && (open || order.status === 'COMPLETED') },
  }).data
  const mayAsk = !!invoice && !invoice.current && order.total > 0
  const delivers =
    order.kind === 'DELIVERY' && (open || settled) && can(tenant, 'WEB_ORDER', 'ORDER')
  const otherPrints = [
    ...(delivers
      ? [
          {
            label: 'In phiếu giao',
            icon: Truck,
            onClick: () =>
              void printing.print({
                store,
                kind: 'DELIVERY',
                documentId: order.id,
                body: () => deliverySlip(tenant, store, order.id),
              }),
          },
        ]
      : []),
  ]

  return (
    <>
      {empty ? (
        <p className="py-6 text-muted-foreground print:hidden">Chưa thêm hàng nào.</p>
      ) : (
        <div className="split lg:grid lg:grid-cols-[minmax(0,1fr)_24rem] print:hidden">
          <div className="max-lg:border-b lg:border-r">
            {order.lines.length === 0 && (
              <p className="py-4 text-muted-foreground">Chưa thêm hàng nào.</p>
            )}
            {STAGES.map((stage) => {
              const lines = order.lines.filter((l) => l.status === stage.status)
              return (
                lines.length > 0 && (
                  <Stage key={stage.status} {...stage} count={lines.length}>
                    {lines.map((l) => (
                      <Line
                        key={l.id}
                        line={l}
                        photoId={photoOf(l.name)}
                        early={open && <CancelFirst store={store} line={l} />}
                      >
                        {open &&
                          (l.pendingCancel ||
                          l.status === 'VOIDED' ||
                          !can(tenant, 'CANCEL_ASK') ? (
                            <span className="w-10 max-sm:hidden pointer-coarse:w-11" />
                          ) : (
                            <Button
                              variant="ghost"
                              size="icon"
                              title="Hủy hàng"
                              className="text-muted-foreground"
                              onClick={() => setCancelling(l)}
                            >
                              <X aria-hidden />
                              <span className="sr-only">Hủy {l.name}</span>
                            </Button>
                          ))}
                      </Line>
                    ))}
                  </Stage>
                )
              )
            })}
          </div>
          {/* Hẹp thì các khối con thuộc thẳng tấm chung, để nút thu dính đáy suốt cả trang. */}
          <div className="max-lg:contents lg:sticky lg:top-(--bar) lg:self-start lg:py-4">
            <div className="max-lg:pad max-lg:pt-4">
              {loyalty &&
                (loyalty.member ||
                  (open && collects && can(tenant, 'LOOKUP') && loyalty.enabled)) && (
                  <BillMember
                    store={store}
                    order={order}
                    loyalty={loyalty}
                    open={open && collects}
                    onPick={() => setAsking('member')}
                  />
                )}
              <Totals store={store} order={order} collects={open && collects} />
            </div>
            {collecting ? (
              <NextStep>
                <Button size="lg" className="w-full" onClick={() => setPaying(true)}>
                  <Banknote aria-hidden />
                  Thu {formatVnd(order.due)}
                </Button>
              </NextStep>
            ) : (
              children && <NextStep>{children}</NextStep>
            )}
            {(open || settled) && (order.subtotal > 0 || order.paid > 0) && (
              <div className="max-lg:pad flex flex-wrap gap-2 pt-2 max-lg:pb-4">
                {can(tenant, 'BILL') && (
                  <Button
                    variant="secondary"
                    className="flex-1"
                    disabled={printing.busy}
                    onClick={printMoney}
                  >
                    <Printer aria-hidden />
                    {settled
                      ? 'In phiếu thanh toán'
                      : order.billPrints > 0
                        ? `In lại lần ${order.billPrints + 1}`
                        : 'In tạm tính'}
                  </Button>
                )}
                {!open && mayAsk && (
                  <Button variant="secondary" className="flex-1" onClick={() => setInvoicing(true)}>
                    <FileCheck aria-hidden />
                    Lấy hóa đơn
                  </Button>
                )}
                <MoreMenu
                  label="Việc khác với bill"
                  items={[
                    ...(open && mayAsk
                      ? [
                          {
                            label: 'Lấy hóa đơn',
                            icon: FileCheck,
                            onClick: () => setInvoicing(true),
                          },
                        ]
                      : []),
                    ...otherPrints,
                    ...(open && can(tenant, 'DISCOUNT') && order.total > 0
                      ? [{ label: 'Giảm giá', icon: Percent, onClick: () => setDiscounting(true) }]
                      : []),
                    ...(open && collects && ownGuest && order.total > 0 && !hasWholeDiscount(order)
                      ? [
                          {
                            label: 'Nhập voucher',
                            icon: Ticket,
                            onClick: () => setAsking('voucher'),
                          },
                        ]
                      : []),
                    // Có tích điểm thì nút gắn khách đã đứng sẵn trên bill.
                    ...(open &&
                    collects &&
                    can(tenant, 'LOOKUP') &&
                    loyalty &&
                    !loyalty.enabled &&
                    !loyalty.member
                      ? [
                          {
                            label: 'Gắn khách',
                            icon: UserPlus,
                            onClick: () => setAsking('member'),
                          },
                        ]
                      : []),
                  ]}
                />
              </div>
            )}
            {invoice?.current && <OrderInvoiceRow store={store} request={invoice.current} />}
            {cashier && order.paid > 0 && <Payments store={store} order={order} />}
          </div>
        </div>
      )}
      {invoicing && (
        <InvoiceAsk
          store={store}
          orderId={order.id}
          suggested={invoice?.suggested ?? undefined}
          onClose={() => setInvoicing(false)}
        />
      )}
      {cancelling && (
        <CancelDialog store={store} line={cancelling} onClose={() => setCancelling(null)} />
      )}
      {asking === 'member' && (
        <MemberDialog store={store} order={order} onClose={() => setAsking(null)} />
      )}
      {asking === 'voucher' && (
        <VoucherDialog store={store} order={order} onClose={() => setAsking(null)} />
      )}
      {discounting && (
        <DiscountDialog store={store} order={order} onClose={() => setDiscounting(false)} />
      )}
      {paying && (
        <PayDialog store={store} order={order} onClose={() => setPaying(false)} onPaid={onPaid} />
      )}
    </>
  )
}

/** Hẹp thì dính đáy, để việc tiếp theo luôn trong tầm ngón tay. */
function NextStep({ children }: { children: ReactNode }) {
  return (
    <div className="max-lg:pad pt-4 max-lg:sticky max-lg:bottom-[calc(3.75rem+env(safe-area-inset-bottom))] max-lg:z-20 max-lg:bg-card max-lg:py-2.5 md:max-lg:bottom-0">
      {children}
    </div>
  )
}

/** Thanh cho thấy đã thu tới đâu. Số còn thiếu nằm sẵn trên nút thu nên không viết lại. */
function Totals({ store, order, collects }: Props & { collects: boolean }) {
  const { role } = useTenant()
  const payments = useListPayments(store.id, order.id, {
    query: { enabled: handlesCash(role) && order.paid > 0 },
  })
  const paidBy = (method: PaymentView['method']) =>
    (payments.data ?? []).filter((p) => p.method === method).reduce((sum, p) => sum + p.amount, 0)
  const onCredit = paidBy('CREDIT')
  const held = paidBy('CHANNEL') + paidBy('COURIER')
  const holder = payments.data?.find((p) => p.courier)?.courier ?? channelOf(order.channel).label
  const deposit = paidBy('DEPOSIT')
  const rows: [string, number][] = []
  const cash = order.paid - onCredit - held - deposit
  if (deposit > 0) rows.push(['Trừ cọc', deposit])
  if (cash > 0) rows.push(['Đã thu', cash])
  if (held > 0) rows.push([`${holder} thu hộ`, held])
  if (onCredit > 0) rows.push(['Ghi nợ', onCredit])
  if (order.refunded > 0) rows.push(['Đã hoàn', order.refunded])
  if (order.status === 'OPEN' && order.paid > 0 && (order.due <= 0 || !collects)) {
    rows.push([order.due < 0 ? 'Thu dư, phải hoàn' : 'Còn thiếu', Math.abs(order.due)])
  }
  return (
    <>
      {(order.discounts.length > 0 || order.surcharge > 0) && (
        <Breakdown store={store} order={order} />
      )}
      <dl className="grid gap-1.5 tabular-nums">
        <div className="flex flex-wrap items-baseline justify-between gap-x-3">
          <dt className="font-medium">Tổng</dt>
          <dd className="display text-2xl">
            <span key={order.total} className="tick">
              {formatVnd(order.total)}
            </span>
          </dd>
        </div>
        {rows.map(([label, amount]) => (
          <div key={label} className="flex justify-between gap-3">
            <dt className="text-muted-foreground">{label}</dt>
            <dd>{formatVnd(amount)}</dd>
          </div>
        ))}
      </dl>
      {order.paid > 0 && order.total > 0 && (
        <progress
          aria-hidden
          className="bar mt-3"
          max={order.total}
          value={Math.max(0, order.total - order.due)}
        />
      )}
    </>
  )
}

/** Đủ rộng cho số có sáu, bảy chữ số, nên nút bỏ ở các dòng thẳng cột với nhau. */
const AMOUNT = 'min-w-24 shrink-0 text-right'

/** Từ cộng hàng tới số phải trả: mỗi khoản một dòng, khoản giảm bỏ được ngay tại dòng đó. */
function Breakdown({ store, order }: Props) {
  const tenant = useTenant()
  const { run, busy } = useAction()
  const removable = order.status === 'OPEN' && can(tenant, 'DISCOUNT')
  const [waiving, setWaiving] = useState(false)
  return (
    <ul aria-label="Cách tính" className="mb-3 grid gap-2 border-b pb-3 tabular-nums">
      <li className="flex justify-between gap-3">
        <span>
          Cộng hàng
          {order.priceGroup && (
            <span className="block text-muted-foreground text-xs">Theo giá {order.priceGroup}</span>
          )}
        </span>
        <span>{formatVnd(order.subtotal)}</span>
      </li>
      {order.discounts.map((d) => {
        const name = discountName(order, d)
        return (
          <li key={d.id} className="flex items-start gap-2">
            <span className="min-w-0 flex-1 break-words">
              <span className="line-clamp-2" title={name}>
                {name}
              </span>
              {d.kind === 'MANUAL' && (
                <span className="line-clamp-2 text-muted-foreground text-xs">
                  {sayReason(DISCOUNT_REASONS[d.reason], d)}
                </span>
              )}
              {d.pending && (
                <StatusPill tone="attention" icon={Hourglass}>
                  Chờ duyệt
                </StatusPill>
              )}
            </span>
            {removable && (
              <Button
                variant="ghost"
                size="icon"
                title="Bỏ khoản này"
                className="-my-2.5 text-muted-foreground"
                disabled={busy}
                onClick={() =>
                  run('Chưa bỏ được', () => putDiscountRemoved(store.id, d.id), `Đã bỏ: ${name}`)
                }
              >
                <X aria-hidden />
                <span className="sr-only">Bỏ {name}</span>
              </Button>
            )}
            <span className={`${AMOUNT} ${d.pending ? 'text-muted-foreground' : ''}`}>
              −{formatVnd(d.value)}
            </span>
          </li>
        )
      })}
      {order.surcharge > 0 && (
        <li className="flex items-start gap-2">
          <span className="flex-1">{SURCHARGE}</span>
          {order.status === 'OPEN' && can(tenant, 'SURCHARGE') && (
            <Button
              variant="ghost"
              size="icon"
              title={`Bỏ ${SURCHARGE.toLowerCase()}`}
              className="-my-2.5 text-muted-foreground"
              onClick={() => setWaiving(true)}
            >
              <X aria-hidden />
              <span className="sr-only">Bỏ {SURCHARGE.toLowerCase()}</span>
            </Button>
          )}
          <span className={AMOUNT}>{formatVnd(order.surcharge)}</span>
        </li>
      )}
      {waiving && (
        <WaiveSurchargeDialog store={store} order={order} onClose={() => setWaiving(false)} />
      )}
    </ul>
  )
}

type StageOf = { status: OrderLineViewStatus; icon: LucideIcon; ink: string }

/** Việc phải làm ngay nằm trên cùng; hàng đã giao lùi xuống dưới. */
const STAGES: StageOf[] = [
  { status: 'READY', icon: HandPlatter, ink: 'text-warn-ink' },
  { status: 'SERVED', icon: CircleCheck, ink: 'text-muted-foreground' },
  { status: 'VOIDED', icon: CircleX, ink: 'text-gone-ink' },
]

/** Các hàng cùng một chặng: một dải tên như nhóm của mọi danh sách khác, rồi tới các dòng. */
function Stage(props: StageOf & { count: number; children: ReactNode }) {
  const { icon: Icon } = props
  const name = LINE_STATUS[props.status]
  return (
    <section aria-label={name} className="group/stage">
      <div className="bleed pad flex min-h-11 items-center gap-2 border-y bg-muted py-1.5 group-first/stage:border-t-0">
        <Icon aria-hidden className={`size-4 shrink-0 ${props.ink}`} />
        <h2 className={`font-medium ${props.status === 'READY' ? 'text-warn-ink' : ''}`}>{name}</h2>
        <span className="flex-1 text-muted-foreground tabular-nums">{props.count}</span>
      </div>
      <ul className="divide-y">{props.children}</ul>
    </section>
  )
}

/** Quản lý chưa kịp duyệt mà khách đang chờ bill: người xin được hủy trước, quản lý xem lại sau. */
function CancelFirst({ store, line }: { store: StoreView; line: OrderLineView }) {
  useClock()
  const { account } = useRouteContext({ from: '__root__' })
  const { run, busy } = useAction()
  const request = line.pendingCancel
  const from = request?.appliesFrom
  if (!from || request.requestedBy !== account.id) return null
  if (Date.parse(from) > Date.now()) {
    return (
      <span className="block pt-1 text-muted-foreground text-xs">
        Chưa ai duyệt thì hủy trước được từ {formatTime(from)}
      </span>
    )
  }
  return (
    <Button
      variant="secondary"
      size="sm"
      className="mt-1.5 flex"
      disabled={busy}
      onClick={() =>
        run(
          'Chưa hủy trước được',
          () => putCancelApplied(store.id, request.id),
          'Đã bớt khỏi bill. Quản lý sẽ xem lại.',
        )
      }
    >
      <CircleX aria-hidden />
      <span>
        Hủy trước, duyệt sau<span className="sr-only">: {line.name}</span>
      </span>
    </Button>
  )
}

type LineProps = {
  line: OrderLineView
  photoId: string | null | undefined
  early: ReactNode
  children: ReactNode
}
function Line({ line, photoId, early, children }: LineProps) {
  const voided = line.status === 'VOIDED'
  return (
    <li
      className={`rise flex items-start gap-x-3 py-3 sm:gap-x-4 ${voided ? 'text-muted-foreground' : ''}`}
    >
      <FoodTile name={line.name} photoId={photoId} kind={tileKind(line)} quiet={voided} />
      <span className="min-w-0 flex-1 break-words">
        <span className="tabular-nums">{line.quantity}×</span>{' '}
        <span className={voided ? '' : 'font-medium'}>{line.name}</span>
        <Extras options={line.options} note={line.note} />
        {line.rate != null && (
          <span className="block text-muted-foreground text-xs tabular-nums">
            {formatVnd(line.rate)}
            {perUnit(line.measure)}
          </span>
        )}
        <span className="flex flex-wrap items-center gap-x-3 gap-y-1 pt-0.5 text-muted-foreground text-xs">
          <span className="tabular-nums">
            <span className="sr-only">ghi lúc </span>
            {formatTime(line.sentAt)}
          </span>
          {line.channelListPrice != null && line.channelListPrice !== line.unitPrice && (
            <span className="tabular-nums">
              bán {formatVnd(line.unitPrice)}, giá kênh {formatVnd(line.channelListPrice)}
            </span>
          )}
          {line.giftId && !voided && (
            <Meta icon={Gift} label="hàng">
              tặng
            </Meta>
          )}
        </span>
        {line.pendingCancel && (
          <span className="mt-1.5 inline-flex items-center gap-1.5 rounded-paper bg-warn px-2 py-0.5 font-normal text-warn-ink text-xs">
            <Hourglass aria-hidden className="size-3.5 shrink-0" />
            <span>
              Chờ duyệt hủy:{' '}
              {sayReason(CANCEL_REASONS[line.pendingCancel.reason], line.pendingCancel)}
            </span>
          </span>
        )}
        {early}
      </span>
      <span className="flex shrink-0 flex-col items-end gap-1 sm:min-h-12 sm:flex-row sm:items-center sm:gap-4">
        <span
          className={`shrink-0 tabular-nums ${voided || line.giftId ? 'text-muted-foreground line-through' : ''}`}
        >
          {formatVnd(line.amount)}
        </span>
        {children}
      </span>
    </li>
  )
}

const REFUND_STATUS = { PENDING: 'chờ duyệt', APPROVED: 'đã hoàn', REJECTED: 'không được duyệt' }

const wayOf = (p: PaymentView, channel: SalesChannel) => {
  if (p.method === 'CREDIT') return { icon: NotebookPen, label: 'Ghi nợ' }
  if (p.method === 'DEPOSIT') return { icon: PiggyBank, label: 'Trừ cọc' }
  if (p.method === 'COURIER') return { icon: Truck, label: `${p.courier} thu hộ` }
  if (p.method === 'CHANNEL')
    return { icon: HandCoins, label: `${channelOf(channel).label} thu hộ` }
  return p.fromReturn
    ? { icon: Repeat2, label: 'Cấn từ hàng trả' }
    : { icon: Banknote, label: 'Tiền mặt' }
}

function refundText(r: RefundView, held: boolean): string {
  const cash = r.amount - r.roundedOff - r.toDebt
  const parts = [
    r.toDebt > 0 && `${held ? 'Trừ tiền thu hộ' : 'Trừ nợ'} ${formatVnd(r.toDebt)}`,
    cash > 0 && `Hoàn ${formatVnd(cash)}`,
  ]
  return parts.filter(Boolean).join(', ')
}

function Payments({ store, order }: Props) {
  const tenant = useTenant()
  const payments = useListPayments(store.id, order.id)
  const [refunding, setRefunding] = useState<PaymentView | null>(null)
  return (
    <section aria-label="Các lần thu" className="pad border-t py-4 lg:bleed lg:mt-5 lg:pb-0">
      <h2 className="display pb-1 text-sm">Các lần thu</h2>
      <ul className="divide-y">
        {payments.data?.map((p) => {
          const refunded = p.refunds
            .filter((r) => r.status !== 'REJECTED')
            .reduce((sum, r) => sum + r.amount, 0)
          return (
            <li key={p.id} className="flex items-center justify-between gap-3 py-2">
              <span className="min-w-0 break-words">
                <span className="flex flex-wrap items-center gap-x-3">
                  <Meta {...wayOf(p, order.channel)}>
                    <span className="font-medium">{formatVnd(p.amount - p.roundedOff)}</span>
                  </Meta>
                  <Meta icon={Clock} label="lúc">
                    {formatTime(p.createdAt)}
                  </Meta>
                </span>
                {p.courier && (
                  <span className="block truncate text-xs" title={p.courier}>
                    {p.courier} thu hộ{p.courierCode && `, mã ${p.courierCode}`}
                  </span>
                )}
                {p.customer && (
                  <span className="block truncate text-xs" title={p.customer}>
                    Ghi nợ {p.customer}
                  </span>
                )}
                {p.roundedOff > 0 && (
                  <span className="block text-muted-foreground text-xs">
                    Bớt lẻ {formatVnd(p.roundedOff)}
                  </span>
                )}
                {p.refunds.map((r) => (
                  <span key={r.id} className="block text-foreground/80 text-xs">
                    {refundText(r, heldByOthers(p.method))}, {REFUND_STATUS[r.status]}: {r.reason}
                  </span>
                ))}
              </span>
              {refunded < p.amount && can(tenant, 'RETURN') && (
                <Button
                  variant={order.status === 'COMPLETED' ? 'ghost' : 'secondary'}
                  onClick={() => setRefunding(p)}
                >
                  Hoàn tiền
                </Button>
              )}
            </li>
          )
        })}
      </ul>
      {refunding && (
        <RefundDialog
          store={store}
          payment={refunding}
          channel={order.channel}
          closed={order.status === 'COMPLETED'}
          onClose={() => setRefunding(null)}
        />
      )}
    </section>
  )
}
