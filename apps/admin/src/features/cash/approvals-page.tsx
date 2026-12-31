import {
  ArrowDownToLine,
  ArrowUpFromLine,
  CalendarDays,
  CircleCheck,
  CircleX,
  Clock,
  Coins,
  Flame,
  Gift,
  HandCoins,
  Hourglass,
  type LucideIcon,
  MessageSquareText,
  NotebookPen,
  Package,
  PackageOpen,
  Percent,
  Printer,
  ReceiptText,
  Repeat2,
  Ticket,
  Undo2,
  User,
  Vault,
  Wallet,
} from 'lucide-react'
import { type ReactNode, useState } from 'react'
import {
  type CancelRequestView,
  type CashApproval,
  type CashApprovalKind,
  type DiscountRequestView,
  type DiscountRequestViewKind,
  type MovementViewKind,
  putCancelDecision,
  putDiscountDecision,
  putMovementDecision,
  putRefundDecision,
  putReturnDecision,
  putStockDecision,
  type ReturnView,
  type StockDocumentView,
  type StoreView,
  useListCancelRequests,
  useListCashApprovals,
  useListDiscountRequests,
  useListStockApprovals,
} from '@/api/generated/api'
import { EmptyState } from '@/components/empty-state'
import { IconTile } from '@/components/icon-tile'
import { ListToolbar, NothingFound } from '@/components/list-toolbar'
import { Meta } from '@/components/meta'
import { PageHeader } from '@/components/page-header'
import { LoadError, LoadingPage } from '@/components/page-states'
import { PagedGroups } from '@/components/pager'
import { StatusPill } from '@/components/status-pill'
import { Button } from '@/components/ui/button'
import { RETURN_REASONS } from '@/features/returns/labels'
import { balance, exchangeText, ReturnLines } from '@/features/returns/return-lines'
import {
  benefitName,
  CANCEL_REASONS,
  DISCOUNT_REASONS,
  LINE_STATUS,
} from '@/features/selling/labels'
import { DocumentPhoto } from '@/features/stock/document-photo'
import { DocumentLines, documentTitle } from '@/features/stock/documents'
import { DOCUMENT_ICON } from '@/features/stock/labels'
import { holderOf, isMarketplace } from '@/lib/channels'
import { formatDateTime, formatTime, formatVnd, searchKey } from '@/lib/format'
import { sayReason } from '@/lib/reasons'
import { useAction } from '@/lib/use-action'
import { say, sayFor } from '@/lib/wording'
import { can, type Right } from '@/session/rights'
import { useTenant } from '@/session/tenant'

export const CASH_KIND: Record<CashApprovalKind | MovementViewKind, string> = {
  REFUND: 'Hoàn tiền',
  RETURN: 'Trả hàng',
  PAY_IN: 'Thu khác',
  PAY_OUT: 'Chi khác',
  SAFE_DROP: 'Nộp két',
  DEBT_PAID: 'Thu nợ',
  DEPOSIT_IN: 'Nhận cọc',
  DEPOSIT_OUT: 'Trả cọc',
}
export const CASH_ICONS: Record<CashApprovalKind | MovementViewKind, LucideIcon> = {
  REFUND: Undo2,
  RETURN: PackageOpen,
  PAY_IN: ArrowDownToLine,
  PAY_OUT: ArrowUpFromLine,
  SAFE_DROP: Vault,
  DEBT_PAID: HandCoins,
  DEPOSIT_IN: HandCoins,
  DEPOSIT_OUT: Undo2,
}
const LIVE = { refetchInterval: 10_000 }

type Kind = 'CANCEL' | 'DISCOUNT' | 'CASH' | 'STOCK'
type Show = 'ALL' | Kind
const KINDS: { key: Kind; label: string; icon: LucideIcon; needs: Right }[] = [
  {
    key: 'CANCEL',
    get label() {
      return say('Hủy món')
    },
    icon: CircleX,
    needs: 'CANCEL_DECIDE',
  },
  { key: 'DISCOUNT', label: 'Giảm, tặng', icon: Percent, needs: 'DISCOUNT_DECIDE' },
  { key: 'CASH', label: 'Tiền', icon: Wallet, needs: 'MONEY_DECIDE' },
  { key: 'STOCK', label: 'Kho', icon: Package, needs: 'STOCK_DECIDE' },
]

export function ApprovalsPage({ store }: { store: StoreView }) {
  const [show, setShow] = useState<Show>('ALL')
  const [find, setFind] = useState('')
  const tenant = useTenant()
  const when = (right: Right) => ({ query: { ...LIVE, enabled: can(tenant, right) } })
  const cancels = useListCancelRequests(store.id, when('CANCEL_DECIDE'))
  const cash = useListCashApprovals(store.id, when('MONEY_DECIDE'))
  const discounts = useListDiscountRequests(store.id, when('DISCOUNT_DECIDE'))
  const stock = useListStockApprovals(store.id, when('STOCK_DECIDE'))
  if (cancels.isLoading || cash.isLoading || discounts.isLoading || stock.isLoading)
    return <LoadingPage />
  const failed = [cancels, cash, discounts, stock].find((q) => q.isError && !q.data)
  if (failed) return <LoadError error={failed.error} retry={() => void failed.refetch()} />
  const key = searchKey(find)
  const has = (...texts: (string | null | undefined)[]) =>
    texts.some((t) => searchKey(t ?? '').includes(key))
  const all = {
    CANCEL: cancels.data ?? [],
    DISCOUNT: discounts.data ?? [],
    CASH: cash.data ?? [],
    STOCK: stock.data ?? [],
  }
  const cards: Record<Kind, ReactNode[]> = {
    CANCEL: all.CANCEL.filter((r) => has(r.itemName, r.orderLabel, r.requestedBy, r.note)).map(
      (r) => <CancelCard key={r.id} store={store} request={r} />,
    ),
    DISCOUNT: all.DISCOUNT.filter((r) => has(r.itemName, r.orderLabel, r.requestedBy, r.note)).map(
      (r) => <DiscountCard key={r.id} store={store} request={r} />,
    ),
    CASH: all.CASH.filter((r) =>
      has(
        CASH_KIND[r.kind],
        r.orderLabel,
        r.requestedBy,
        r.reason,
        r.supplier,
        r.depositor,
        ...(r.returned?.lines.map((l) => l.name) ?? []),
      ),
    ).map((r) =>
      r.returned ? (
        <ReturnCard key={r.id} store={store} request={r} returned={r.returned} />
      ) : (
        <CashCard key={r.id} store={store} request={r} />
      ),
    ),
    STOCK: all.STOCK.filter((d) =>
      has(documentTitle(d), d.createdBy, d.note, ...d.lines.map((l) => l.name)),
    ).map((d) => <StockCard key={d.id} store={store} document={d} />),
  }
  const count = KINDS.reduce((sum, k) => sum + all[k.key].length, 0)
  // Duyệt xong mục cuối của một loại thì tự về "Tất cả", không để màn hình trống.
  const on = show !== 'ALL' && all[show].length > 0 ? show : 'ALL'
  const groups = KINDS.filter((k) => (on === 'ALL' || on === k.key) && cards[k.key].length > 0).map(
    (k) => ({ ...k, rows: cards[k.key] }),
  )
  return (
    <>
      <PageHeader
        title="Cần duyệt"
        hint="Từ chối một khoản thu, chi hay nộp két thì khoản đó thành tiền thiếu của ca."
      />
      <ListToolbar
        total={count}
        search={{
          label: sayFor('Tìm món, bàn, người xin', 'Tìm hàng, người xin'),
          value: find,
          onChange: setFind,
        }}
        filters={[
          { key: 'ALL', label: 'Tất cả', count },
          ...KINDS.filter((k) => can(tenant, k.needs)).map((k) => ({
            ...k,
            count: all[k.key].length,
          })),
        ]}
        filter={on}
        onFilter={setShow}
      />
      {count === 0 && <EmptyState icon={CircleCheck} title="Không có việc nào đang chờ." />}
      {count > 0 && groups.length === 0 && <NothingFound onClear={() => setFind('')} />}
      <PagedGroups groups={groups} label="việc cần duyệt" filter={`${on}|${find}`}>
        {(paged) =>
          paged.map(({ key: kind, label, icon: Icon, rows }) => (
            <section key={kind} aria-label={label} className="bleed border-b">
              <h2 className="pad flex items-center gap-2 bg-muted py-2 font-medium">
                <Icon aria-hidden className="size-4.5 text-muted-foreground" />
                {label}
                <span className="font-normal text-muted-foreground tabular-nums">
                  {cards[kind].length}
                </span>
              </h2>
              <ul className="divide-y">{rows}</ul>
            </section>
          ))
        }
      </PagedGroups>
    </>
  )
}

function CancelCard({ store, request: r }: { store: StoreView; request: CancelRequestView }) {
  const used = r.goods ? r.lineStatus === 'SERVED' : r.lineStatus !== 'SENT'
  return (
    <Card
      icon={CircleX}
      title={`Hủy ${r.quantity}× ${r.itemName}`}
      amount={r.amount}
      canDecide={r.canDecide}
      approveLabel={r.appliedAt ? 'Đồng ý' : `Cho hủy ${formatVnd(r.amount)}`}
      rejectLabel={r.appliedAt ? 'Không đồng ý' : 'Không hủy'}
      decide={(approve) => putCancelDecision(store.id, r.id, { approve })}
    >
      <Facts table={r.orderLabel} by={r.requestedBy} verb="xin lúc" at={r.requestedAt} />
      <Reason>{sayReason(CANCEL_REASONS[r.reason], r)}</Reason>
      {r.appliedAt && (
        <p className="text-muted-foreground text-sm">
          Đã bớt khỏi bill lúc {formatTime(r.appliedAt)}. Không đồng ý thì ghi vào nhật ký, bill
          không đổi.
        </p>
      )}
      <p className="flex flex-wrap items-center gap-1.5 empty:hidden">
        {r.appliedAt && (
          <StatusPill tone="attention" icon={Clock}>
            Đã hủy trước
          </StatusPill>
        )}
        {used ? (
          <StatusPill tone="attention" icon={Flame}>
            {LINE_STATUS[r.lineStatus]}
          </StatusPill>
        ) : (
          r.needsManager &&
          !r.goods && (
            <StatusPill tone="attention" icon={Printer}>
              Đã in tạm tính
            </StatusPill>
          )
        )}
      </p>
    </Card>
  )
}

function StockCard({ store, document: d }: { store: StoreView; document: StockDocumentView }) {
  const count = d.kind === 'COUNT'
  return (
    <Card
      icon={DOCUMENT_ICON[d.kind]}
      title={documentTitle(d)}
      canDecide={d.canDecide}
      approveLabel={count ? 'Sửa sổ theo số đếm' : 'Cho xuất'}
      rejectLabel={count ? 'Không sửa' : 'Không xuất'}
      decide={(approve) => putStockDecision(store.id, d.id, { approve })}
    >
      <Facts by={d.createdBy} verb="gửi lúc" at={d.createdAt} />
      {d.note && <Reason>{d.note}</Reason>}
      <DocumentLines lines={d.lines} />
      <DocumentPhoto storeId={store.id} document={d} />
    </Card>
  )
}

const BENEFIT_ICONS: Partial<Record<DiscountRequestViewKind, LucideIcon>> = {
  VOUCHER: Ticket,
  POINTS: Coins,
}

function DiscountCard({ store, request: r }: { store: StoreView; request: DiscountRequestView }) {
  const benefit = benefitName(r)
  const what =
    benefit ??
    (r.itemName
      ? `Tặng ${r.quantity}× ${r.itemName}`
      : `Giảm ${r.percent ? `${r.percent}% ` : ''}toàn đơn`)
  return (
    <Card
      icon={BENEFIT_ICONS[r.kind] ?? (r.itemName ? Gift : Percent)}
      title={what}
      amount={r.value}
      canDecide={r.canDecide}
      {...(r.needsOwner && { waiting: say('Cần chủ quán duyệt') })}
      approveLabel={`Cho giảm ${formatVnd(r.value)}`}
      rejectLabel="Không giảm"
      decide={(approve) => putDiscountDecision(store.id, r.id, { approve })}
    >
      <Facts table={r.orderLabel} by={r.requestedBy} verb="xin lúc" at={r.requestedAt} />
      {!benefit && <Reason>{sayReason(DISCOUNT_REASONS[r.reason], r)}</Reason>}
      <p className="flex flex-wrap items-center gap-1.5">
        <StatusPill tone="plain" icon={ReceiptText}>
          Còn {formatVnd(r.totalAfter)}
        </StatusPill>
        {r.billPrinted && (
          <StatusPill tone="attention" icon={Printer}>
            Đã in tạm tính
          </StatusPill>
        )}
      </p>
    </Card>
  )
}

/** Đủ để quyết trên điện thoại: trả gì, tình trạng, bán từ bao giờ, đổi lấy gì, ai đưa ai bao nhiêu. */
function ReturnCard(props: { store: StoreView; request: CashApproval; returned: ReturnView }) {
  const { store, request: r, returned } = props
  const { exchange, soldAt } = returned
  const rest = balance(returned)
  return (
    <Card
      icon={exchange ? Repeat2 : CASH_ICONS.RETURN}
      title={exchange ? 'Đổi hàng' : CASH_KIND.RETURN}
      amount={r.amount}
      canDecide={r.canDecide}
      approveLabel={`Duyệt ${formatVnd(r.amount)}`}
      rejectLabel="Từ chối"
      decide={(approve) => putReturnDecision(store.id, r.id, { approve })}
    >
      <Facts table={r.orderLabel} by={r.requestedBy} verb="lập lúc" at={r.requestedAt} />
      <Reason>{sayReason(RETURN_REASONS[returned.reason], returned)}</Reason>
      <div className="my-1.5 max-w-xl border-y py-2">
        <ReturnLines returned={returned} />
      </div>
      {exchange && (
        <p className="flex items-start gap-1.5 pb-1.5">
          <Repeat2 aria-hidden className="mt-0.5 size-4 shrink-0 text-primary" />
          <span className="min-w-0 break-words">Lấy {exchangeText(returned)}</span>
        </p>
      )}
      <p className="flex flex-wrap items-center gap-1.5">
        {soldAt && (
          <StatusPill tone="plain" icon={CalendarDays}>
            Bán {formatDateTime(soldAt)}
          </StatusPill>
        )}
        {exchange && (
          <StatusPill tone="plain" icon={Wallet}>
            {rest.label} {formatVnd(rest.amount)}
          </StatusPill>
        )}
        {(!exchange || returned.toCustomer > 0) && (
          <ToDebt amount={returned.toDebt} cash={returned.toCustomer} request={r} />
        )}
      </p>
    </Card>
  )
}

function CashCard({ store, request: r }: { store: StoreView; request: CashApproval }) {
  const payee = r.supplier ?? r.depositor
  const decide = r.kind === 'REFUND' ? putRefundDecision : putMovementDecision
  // `amount` là tiền mặt ra vào két; phần trừ nợ đứng ngoài nên phải cộng lại mới ra khoản xin.
  const whole = r.amount + r.toDebt
  return (
    <Card
      icon={CASH_ICONS[r.kind]}
      title={CASH_KIND[r.kind]}
      amount={whole}
      canDecide={r.canDecide}
      approveLabel={`Duyệt ${formatVnd(whole)}`}
      rejectLabel="Từ chối"
      decide={(approve) => decide(store.id, r.id, { approve })}
    >
      <Facts table={r.orderLabel} by={r.requestedBy} verb="ghi lúc" at={r.requestedAt} />
      <Reason>{payee ? `${payee}: ${r.reason}` : r.reason}</Reason>
      <p className="flex flex-wrap gap-1.5 empty:hidden">
        <ToDebt amount={r.toDebt} cash={r.amount} request={r} />
      </p>
    </Card>
  )
}

/** Bill ghi nợ hay sàn thu hộ: phần nào trừ vào sổ, phần nào mới ra tiền mặt. */
function ToDebt(props: { amount: number; cash: number; request: CashApproval }) {
  const { amount, cash, request } = props
  if (amount === 0) return null
  const holder =
    request.courier || (request.channel && isMarketplace(request.channel))
      ? holderOf(request.courier ? { courier: request.courier } : request).label
      : undefined
  return (
    <>
      <StatusPill tone="plain" icon={NotebookPen}>
        {holder ? `Trừ tiền ${holder} nợ` : 'Trừ nợ'} {formatVnd(amount)}
      </StatusPill>
      <StatusPill tone="plain" icon={Wallet}>
        Tiền mặt {formatVnd(cash)}
      </StatusPill>
    </>
  )
}

const Reason = ({ children }: { children: string }) => (
  <p className="flex min-w-0 gap-1.5">
    <MessageSquareText aria-hidden className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
    <span className="line-clamp-2 min-w-0 break-words" title={children}>
      {children}
    </span>
  </p>
)

/** Bàn nào, ai, lúc nào: một hàng, giống nhau ở mọi loại việc. */
const Facts = (props: {
  table?: string | null | undefined
  by: string
  verb: string
  at: string
}) => (
  <p className="flex min-w-0 items-center gap-x-3 whitespace-nowrap text-muted-foreground">
    {props.table && (
      <span className="min-w-0 shrink truncate text-foreground" title={props.table}>
        {props.table}
      </span>
    )}
    <span className="inline-flex shrink-0">
      <Meta icon={Clock} label={props.verb}>
        {formatTime(props.at)}
      </Meta>
    </span>
    <span className="flex min-w-16 flex-1 items-center gap-1.5" title={props.by}>
      <User aria-hidden className="size-4 shrink-0" />
      <span className="min-w-0 truncate">{props.by}</span>
    </span>
  </p>
)

function Card(props: {
  icon: LucideIcon
  title: string
  amount?: number
  canDecide: boolean
  /** Vì sao mình không duyệt được, khi không phải vì mình là người xin. */
  waiting?: string
  approveLabel: string
  rejectLabel: string
  decide: (approve: boolean) => Promise<unknown>
  children: ReactNode
}) {
  const { run, busy } = useAction()
  const { title, amount } = props
  const act = (approve: boolean) =>
    run(
      'Chưa ghi được quyết định',
      () => props.decide(approve),
      `${approve ? 'Đã duyệt' : 'Đã từ chối'}: ${title}${amount === undefined ? '' : ` ${formatVnd(amount)}`}`,
    )
  return (
    <li className="pad grid gap-x-6 gap-y-3 py-4 lg:grid-cols-[minmax(0,1fr)_19rem] lg:items-start">
      <div className="flex min-w-0 gap-3">
        <IconTile icon={props.icon} />
        <div className="grid min-w-0 flex-1 gap-1">
          <h3 className="display flex items-start justify-between gap-3 text-sm">
            <span className="line-clamp-2 min-w-0 break-words" title={title}>
              {title}
            </span>
            {amount !== undefined && (
              <span className="shrink-0 tabular-nums">{formatVnd(amount)}</span>
            )}
          </h3>
          {props.children}
        </div>
      </div>
      {props.canDecide ? (
        <div className="grid grid-cols-2 gap-2 sm:flex sm:pl-13 lg:justify-end lg:pl-0">
          <Button variant="secondary" disabled={busy} onClick={() => act(false)}>
            {props.rejectLabel}
          </Button>
          <Button variant="soft" disabled={busy} onClick={() => act(true)}>
            {props.approveLabel}
          </Button>
        </div>
      ) : (
        <p
          className="flex items-center max-lg:pl-13 lg:min-h-10 lg:justify-self-end"
          {...(!props.waiting && { title: 'Bạn là người xin, nên cần người khác duyệt' })}
        >
          <StatusPill tone="plain" icon={Hourglass}>
            {props.waiting ?? 'Chờ người khác duyệt'}
          </StatusPill>
        </p>
      )}
    </li>
  )
}
