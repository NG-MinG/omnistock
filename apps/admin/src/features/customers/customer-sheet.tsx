import { Link } from '@tanstack/react-router'
import {
  ArrowRightLeft,
  Building2,
  Cake,
  Clock,
  Coins,
  Copy,
  Hourglass,
  IdCard,
  type LucideIcon,
  Mail,
  MapPin,
  NotebookPen,
  Pencil,
  Phone,
  ReceiptText,
  Scale,
  StickyNote,
  Undo2,
  User,
  UserX,
  Wallet,
} from 'lucide-react'
import { useState } from 'react'
import {
  type CustomerEntryView,
  type CustomerView,
  putCustomerAdjustment,
  putCustomerErasure,
  type StoreView,
} from '@/api/generated/api'
import { ActionDialog } from '@/components/action-dialog'
import { Facts } from '@/components/facts'
import { IconTile } from '@/components/icon-tile'
import { LabeledField } from '@/components/labeled-field'
import { Meta } from '@/components/meta'
import { MoneyInput } from '@/components/money-input'
import { MoreMenu } from '@/components/more-menu'
import { OlderRows } from '@/components/older-rows'
import { LoadError, LoadingPage } from '@/components/page-states'
import { Paged } from '@/components/pager'
import { StatusPill } from '@/components/status-pill'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Sheet, SheetContent, SheetFooter, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { toast } from '@/components/ui/toast'
import { ViewSwitch } from '@/components/view-switch'
import { formatDateTime, formatVnd } from '@/lib/format'
import { billingText, showDay } from '@/lib/profile'
import { useTenant } from '@/session/tenant'
import { useCustomerLedger } from './ledgers'
import { AdjustPoints, PointsBook, PointsHead } from './points-book'
import { SiteDebts } from './site-debts'

type Props = {
  store: StoreView
  customer: CustomerView
  onEdit: () => void
  onClose: () => void
}

const owes = (debt: number) => (debt === 0 ? 'Hết nợ' : `Nợ ${formatVnd(debt)}`)

/** Hai sổ của một khách: nợ và điểm, từng lần thêm bớt. */
export function CustomerSheet({ store, customer, onEdit, onClose }: Props) {
  const { role } = useTenant()
  const { query, first, rows: entries } = useCustomerLedger(customer.id)
  const [asking, setAsking] = useState<'adjust' | 'points' | 'erase' | null>(null)
  // Khách chỉ tích điểm thì mở thẳng sổ điểm.
  const [book, setBook] = useState<'debt' | 'points' | 'profile'>(
    customer.debt > 0 || customer.creditLimit > 0 ? 'debt' : 'points',
  )
  const c = first?.customer ?? customer
  const owner = role === 'OWNER'
  return (
    <>
      <Sheet open onOpenChange={(open) => !open && onClose()}>
        <SheetContent>
          <SheetHeader className="border-b">
            <SheetTitle className="break-words pr-8">{c.name}</SheetTitle>
            <div className="py-2">
              <ViewSwitch
                named
                label="Sổ của khách"
                views={[
                  { key: 'debt', label: 'Nợ', icon: NotebookPen },
                  { key: 'points', label: 'Điểm', icon: Coins },
                  { key: 'profile', label: 'Hồ sơ', icon: IdCard },
                ]}
                current={book}
                onChange={setBook}
              />
            </div>
            {book === 'points' && <PointsHead customerId={c.id} />}
            {book === 'debt' && (
              <>
                <p className="flex flex-wrap items-center gap-x-3 gap-y-1">
                  <span className="display text-2xl tabular-nums">{owes(c.debt)}</span>
                  {c.overdue && (
                    <StatusPill tone="attention" icon={Hourglass}>
                      Quá hạn
                    </StatusPill>
                  )}
                </p>
                {c.creditLimit > 0 && (
                  <>
                    <progress
                      aria-label="Đã dùng hạn mức nợ"
                      className="bar"
                      max={c.creditLimit}
                      value={Math.min(c.debt, c.creditLimit)}
                    />
                    <p className="text-muted-foreground text-xs tabular-nums">
                      Tối đa {formatVnd(c.creditLimit)}, trả trong {c.creditDays} ngày
                    </p>
                  </>
                )}
              </>
            )}
            {c.phone && (
              <a
                className="inline-flex w-fit items-center gap-1.5 font-normal text-primary underline-offset-4 hover:underline"
                href={`tel:${c.phone}`}
              >
                <Phone aria-hidden className="size-4" />
                {c.phone}
              </a>
            )}
          </SheetHeader>
          {/* biome-ignore lint/a11y/noNoninteractiveTabindex: vùng cuộn phải tới được bằng bàn phím */}
          <div tabIndex={0} className="flex-1 overflow-y-auto overscroll-contain px-4 outline-none">
            {book === 'points' && <PointsBook store={store} customerId={c.id} />}
            {book === 'profile' && <Profile customer={c} />}
            {book === 'debt' && (
              <>
                {c.debt > 0 && <SiteDebts customerId={c.id} />}
                {query.isPending && <LoadingPage shape="rows" />}
                {query.isError && !first && (
                  <LoadError error={query.error} retry={() => void query.refetch()} />
                )}
                {entries?.length === 0 && (
                  <p className="py-4 text-muted-foreground">
                    {c.creditLimit > 0
                      ? 'Chưa nợ lần nào. Khi thu tiền một bill, chọn Ghi nợ.'
                      : 'Khách này chưa được nợ. Bấm Sửa để đặt mức tối đa.'}
                  </p>
                )}
                <Paged rows={entries ?? []} label="sổ nợ" inset>
                  {(rows) => (
                    <ul className="divide-y">
                      {rows.map((e) => (
                        <Entry key={e.id} store={store} entry={e} />
                      ))}
                    </ul>
                  )}
                </Paged>
                <OlderRows query={query} loaded={entries?.length ?? 0} inset />
              </>
            )}
          </div>
          <SheetFooter className="flex-row border-t">
            <Button variant="secondary" className="flex-1" onClick={onEdit}>
              <Pencil aria-hidden />
              Sửa
            </Button>
            <MoreMenu
              items={
                owner
                  ? [
                      { label: 'Điều chỉnh nợ', icon: Scale, onClick: () => setAsking('adjust') },
                      { label: 'Cộng, trừ điểm', icon: Coins, onClick: () => setAsking('points') },
                      {
                        label: 'Xóa thông tin khách',
                        icon: UserX,
                        onClick: () => setAsking('erase'),
                      },
                    ]
                  : []
              }
            />
          </SheetFooter>
        </SheetContent>
      </Sheet>
      {asking === 'adjust' && <Adjust store={store} customer={c} onClose={() => setAsking(null)} />}
      {asking === 'points' && <AdjustPoints customer={c} onClose={() => setAsking(null)} />}
      {asking === 'erase' && (
        <ActionDialog
          title={`Xóa thông tin ${c.name}`}
          description="Tên, số điện thoại và cả hồ sơ mất hẳn, không lấy lại được. Điểm về 0. Bill và sổ nợ cũ vẫn còn nhưng không biết là của ai."
          submitLabel="Xóa thông tin"
          onClose={() => setAsking(null)}
          onSubmit={async () => {
            await putCustomerErasure(c.id)
            onClose()
            return undefined
          }}
        />
      )}
    </>
  )
}

function Profile({ customer: { details: d } }: { customer: CustomerView }) {
  const billing = billingText({ ...d, email: null }) && billingText(d)
  const facts = [
    { icon: MapPin, label: 'Địa chỉ', value: d.address },
    { icon: Mail, label: 'Email', value: d.email, ...(d.email && { href: `mailto:${d.email}` }) },
    { icon: Cake, label: 'Ngày sinh', value: showDay(d.birthday) },
    { icon: StickyNote, label: 'Ghi chú', value: d.note },
    { icon: Building2, label: 'Đơn vị', value: d.companyName },
    { icon: ReceiptText, label: 'Mã số thuế', value: d.taxCode },
    { icon: MapPin, label: 'Địa chỉ trên hóa đơn', value: d.billingAddress },
  ]
  if (!facts.some((f) => f.value)) {
    return <p className="py-4 text-muted-foreground">Chưa có gì. Bấm Sửa để ghi thêm.</p>
  }
  return (
    <div className="grid justify-items-start gap-2 py-1">
      <div className="w-full">
        <Facts facts={facts} />
      </div>
      {billing && (
        <Button
          variant="secondary"
          onClick={async () => {
            await navigator.clipboard.writeText(billing)
            toast.add({ title: 'Đã chép thông tin hóa đơn' })
          }}
        >
          <Copy aria-hidden />
          Chép thông tin hóa đơn
        </Button>
      )}
    </div>
  )
}

const ENTRY: Record<CustomerEntryView['kind'], { label: string; icon: LucideIcon }> = {
  CHARGE: { label: 'Ghi nợ', icon: NotebookPen },
  PAID: { label: 'Khách trả', icon: Wallet },
  RETURNED: { label: 'Trừ do hoàn, trả hàng', icon: Undo2 },
  ADJUSTED: { label: 'Điều chỉnh', icon: Scale },
}

function Entry({ store, entry: e }: { store: StoreView; entry: CustomerEntryView }) {
  const tenant = useTenant()
  const { label, icon } = ENTRY[e.kind]
  return (
    <li className="grid grid-cols-[auto_minmax(0,1fr)_auto] gap-x-3 py-2.5">
      <span className="row-span-2 self-center">
        <IconTile icon={icon} quiet={e.amount < 0} />
      </span>
      <span className="break-words font-normal">
        {label}
        {e.orderId && e.orderLabel && (
          <>
            {' '}
            {e.store === store.name ? (
              <Link
                to="/shops/$tenantId/orders/$orderId"
                params={{ tenantId: tenant.id, orderId: e.orderId }}
                search={{ store: store.id }}
                className="text-primary underline underline-offset-4"
              >
                {e.orderLabel}
              </Link>
            ) : (
              e.orderLabel
            )}
          </>
        )}
        {e.note && <span className="font-normal">: {e.note}</span>}
      </span>
      <span className={`text-right font-medium tabular-nums ${e.amount < 0 ? 'text-primary' : ''}`}>
        {e.amount > 0 ? '+' : '−'}
        {formatVnd(Math.abs(e.amount))}
      </span>
      <span className="flex flex-wrap gap-x-3 text-muted-foreground text-xs">
        <Meta icon={Clock} label="lúc">
          {formatDateTime(e.at)}
        </Meta>
        <Meta icon={User} label="bởi">
          {e.actor}
        </Meta>
      </span>
      <span className="text-right text-muted-foreground text-xs tabular-nums">
        {owes(e.balance)}
      </span>
    </li>
  )
}

/** Người dùng nhập số nợ đúng; phần chênh do màn hình tính để không phải nghĩ dấu cộng trừ. */
function Adjust(props: { store: StoreView; customer: CustomerView; onClose: () => void }) {
  const { store, customer, onClose } = props
  const [id] = useState(() => crypto.randomUUID())
  // Chụp lúc mở hộp: phần chênh phải tính từ đúng con số người dùng đang nhìn.
  const [debt] = useState(customer.debt)
  const [right, setRight] = useState<number | null>(null)
  const [note, setNote] = useState('')
  const change = right === null ? 0 : right - debt
  return (
    <ActionDialog
      title={`Điều chỉnh nợ ${customer.name}`}
      description="Dùng khi khai nợ cũ, ghi sai, hoặc bỏ khoản không đòi được. Khách trả tiền thì thu ở Tiền và ca."
      submitLabel="Ghi điều chỉnh"
      onClose={onClose}
      onSubmit={async () => {
        if (right === null) return 'Nhập số nợ đúng, hết nợ thì ghi 0'
        if (change === 0) return 'Số này đang đúng với sổ'
        if (!note.trim()) return 'Nhập lý do'
        await putCustomerAdjustment(customer.id, id, {
          storeId: store.id,
          amount: change,
          note: note.trim(),
        })
        return undefined
      }}
    >
      <p className="flex items-center gap-2 text-muted-foreground tabular-nums">
        <ArrowRightLeft aria-hidden className="size-4" />
        Sổ đang ghi: {owes(debt).toLowerCase()}
      </p>
      <LabeledField
        label="Số nợ đúng"
        required
        hint={
          change === 0
            ? undefined
            : `Ghi thêm ${change > 0 ? '+' : '−'}${formatVnd(Math.abs(change))}`
        }
      >
        {(c) => (
          <MoneyInput placeholder="Số nợ đã đối chiếu" {...c} value={right} onChange={setRight} />
        )}
      </LabeledField>
      <LabeledField label="Lý do" required>
        {(c) => (
          <Input
            placeholder="Ví dụ: ghi nhầm bill hôm qua"
            {...c}
            maxLength={200}
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
        )}
      </LabeledField>
    </ActionDialog>
  )
}
