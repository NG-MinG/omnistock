import {
  ArrowRightLeft,
  Banknote,
  Clock,
  IdCard,
  Landmark,
  type LucideIcon,
  Mail,
  MapPin,
  Pencil,
  Phone,
  ReceiptText,
  Scale,
  StickyNote,
  Undo2,
  User,
  Wallet,
} from 'lucide-react'
import { useState } from 'react'
import {
  type DebtEntryView,
  putDebtAdjustment,
  putSupplierPayment,
  type StoreView,
  type SupplierDebtView,
} from '@/api/generated/api'
import { ActionDialog } from '@/components/action-dialog'
import { ChoiceGrid } from '@/components/choice-grid'
import { Facts, telLink } from '@/components/facts'
import { IconTile } from '@/components/icon-tile'
import { LabeledField } from '@/components/labeled-field'
import { Meta } from '@/components/meta'
import { MoneyInput } from '@/components/money-input'
import { MoreMenu } from '@/components/more-menu'
import { OlderRows } from '@/components/older-rows'
import { LoadError, LoadingPage } from '@/components/page-states'
import { Paged } from '@/components/pager'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Sheet, SheetContent, SheetFooter, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { ViewSwitch } from '@/components/view-switch'
import { formatDateTime, formatVnd } from '@/lib/format'
import { useTenant } from '@/session/tenant'
import { useSupplierLedger } from './batched'
import { DueMark } from './supplier-due'

type Props = {
  store: StoreView
  supplier: SupplierDebtView
  onEdit: () => void
  onClose: () => void
}

export const debtText = (debt: number) =>
  debt < 0 ? `Trả trước ${formatVnd(-debt)}` : debt === 0 ? 'Hết nợ' : `Nợ ${formatVnd(debt)}`

/** Sổ công nợ: từng lần nợ thêm, trả bớt và còn nợ sau đó. */
export function SupplierSheet({ store, supplier, onEdit, onClose }: Props) {
  const { role } = useTenant()
  const { query, first, rows: entries } = useSupplierLedger(store.id, supplier.id)
  const [asking, setAsking] = useState<'pay' | 'adjust' | null>(null)
  const [view, setView] = useState<'debt' | 'profile'>('debt')
  const d = supplier.details
  const facts = [
    { icon: User, label: 'Người liên hệ', value: d?.contactName },
    { icon: MapPin, label: 'Địa chỉ', value: d?.address },
    { icon: ReceiptText, label: 'Mã số thuế', value: d?.taxCode },
    { icon: Mail, label: 'Email', value: d?.email, ...(d?.email && { href: `mailto:${d.email}` }) },
    { icon: StickyNote, label: 'Ghi chú', value: d?.note },
  ]
  const debt = first?.debt ?? supplier.debt ?? 0
  return (
    <>
      <Sheet open onOpenChange={(open) => !open && onClose()}>
        <SheetContent>
          <SheetHeader className="border-b">
            <SheetTitle className="break-words pr-8">{supplier.name}</SheetTitle>
            <div className="py-2">
              <ViewSwitch
                named
                label="Xem"
                views={[
                  { key: 'debt', label: 'Công nợ', icon: Wallet },
                  { key: 'profile', label: 'Hồ sơ', icon: IdCard },
                ]}
                current={view}
                onChange={setView}
              />
            </div>
            <p className="display text-2xl tabular-nums">{debtText(debt)}</p>
            {supplier.termDays != null && (
              <p className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <DueMark due={supplier.due ?? null} />
                <span className="text-muted-foreground tabular-nums">
                  {supplier.termDays === 0 ? 'Trả ngay' : `Được nợ ${supplier.termDays} ngày`}
                </span>
              </p>
            )}
            {supplier.phone && (
              <a
                className="inline-flex w-fit items-center gap-1.5 font-normal text-primary underline-offset-4 hover:underline"
                href={telLink(supplier.phone)}
              >
                <Phone aria-hidden className="size-4" />
                {supplier.phone}
              </a>
            )}
          </SheetHeader>
          {/* biome-ignore lint/a11y/noNoninteractiveTabindex: vùng cuộn phải tới được bằng bàn phím */}
          <div tabIndex={0} className="flex-1 overflow-y-auto overscroll-contain px-4 outline-none">
            {view === 'profile' &&
              (facts.some((f) => f.value) ? (
                <Facts facts={facts} />
              ) : (
                <p className="py-4 text-muted-foreground">
                  Chưa có gì. Chọn “Sửa nhà cung cấp” để ghi thêm.
                </p>
              ))}
            {view === 'debt' && (
              <>
                {query.isPending && <LoadingPage shape="rows" />}
                {query.isError && !first && (
                  <LoadError error={query.error} retry={() => void query.refetch()} />
                )}
                {entries?.length === 0 && (
                  <p className="py-4 text-muted-foreground">
                    Chưa có khoản nào. Ghi giá phiếu nhập thì nợ hiện ở đây.
                  </p>
                )}
                <Paged rows={entries ?? []} label="sổ công nợ" inset>
                  {(rows) => (
                    <ul className="divide-y">
                      {rows.map((e) => (
                        <Entry key={e.id} entry={e} />
                      ))}
                    </ul>
                  )}
                </Paged>
                <OlderRows query={query} loaded={entries?.length ?? 0} inset />
              </>
            )}
          </div>
          <SheetFooter className="flex-row border-t">
            <Button className="flex-1" onClick={() => setAsking('pay')}>
              <Banknote aria-hidden />
              Ghi đã trả
            </Button>
            <MoreMenu
              items={[
                { label: 'Sửa nhà cung cấp', icon: Pencil, onClick: onEdit },
                ...(role === 'OWNER'
                  ? [{ label: 'Điều chỉnh nợ', icon: Scale, onClick: () => setAsking('adjust') }]
                  : []),
              ]}
            />
          </SheetFooter>
        </SheetContent>
      </Sheet>
      {asking === 'pay' && (
        <Pay store={store} supplier={supplier} debt={debt} onClose={() => setAsking(null)} />
      )}
      {asking === 'adjust' && (
        <Adjust store={store} supplier={supplier} debt={debt} onClose={() => setAsking(null)} />
      )}
    </>
  )
}

const PAID_BY = { DRAWER: 'từ két', CASH: 'tiền mặt', TRANSFER: 'chuyển khoản' }
const ENTRY: Record<DebtEntryView['kind'], { label: string; icon: LucideIcon }> = {
  BILL: { label: 'Nhập hàng', icon: ReceiptText },
  RETURN: { label: 'Trả hàng', icon: Undo2 },
  PAYMENT: { label: 'Đã trả', icon: Wallet },
  ADJUSTMENT: { label: 'Điều chỉnh', icon: Scale },
}

function Entry({ entry: e }: { entry: DebtEntryView }) {
  const { label, icon } = ENTRY[e.kind]
  return (
    <li className="grid grid-cols-[auto_minmax(0,1fr)_auto] gap-x-3 py-2.5">
      <span className="row-span-2 self-center">
        <IconTile icon={icon} quiet={e.amount < 0} />
      </span>
      <span className="break-words font-normal">
        {label}
        {e.method && ` ${PAID_BY[e.method]}`}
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
          {e.by}
        </Meta>
      </span>
      <span className="text-right text-muted-foreground text-xs tabular-nums">
        {debtText(e.balance)}
      </span>
    </li>
  )
}

type AskProps = { store: StoreView; supplier: SupplierDebtView; debt: number; onClose: () => void }

function Pay({ store, supplier, debt, onClose }: AskProps) {
  const [id] = useState(() => crypto.randomUUID())
  const [method, setMethod] = useState<'TRANSFER' | 'CASH' | ''>('')
  const [amount, setAmount] = useState<number | null>(debt > 0 ? debt : null)
  const [note, setNote] = useState('')
  return (
    <ActionDialog
      title={`Đã trả ${supplier.name}`}
      description="Chỉ ghi tiền trả ngoài két. Lấy tiền trong két thì ghi Chi khác ở Tiền và ca."
      submitLabel={`Ghi đã trả ${amount ? formatVnd(amount) : ''}`.trim()}
      onClose={onClose}
      onSubmit={async () => {
        if (!method) return 'Chọn cách trả'
        if (!amount) return 'Nhập số tiền'
        await putSupplierPayment(store.id, supplier.id, id, {
          method,
          amount,
          note: note.trim() || null,
        })
        return undefined
      }}
    >
      <ChoiceGrid
        legend="Cách trả"
        options={[
          { value: 'TRANSFER', label: 'Chuyển khoản', icon: Landmark },
          { value: 'CASH', label: 'Tiền mặt ngoài két', icon: Banknote },
        ]}
        value={method}
        onChange={setMethod}
      />
      <LabeledField
        label="Số tiền"
        required
        hint={amount ? `Sau khi trả: ${debtText(debt - amount).toLowerCase()}` : undefined}
      >
        {(c) => <MoneyInput {...c} value={amount} onChange={setAmount} />}
      </LabeledField>
      <LabeledField label="Ghi chú">
        {(c) => (
          <Input
            placeholder="Ví dụ: trả tiền hàng tuần 3"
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

/** Người dùng nhập số nợ đúng; phần chênh do màn hình tính để không phải nghĩ dấu cộng trừ. */
function Adjust({ store, supplier, debt, onClose }: AskProps) {
  const [id] = useState(() => crypto.randomUUID())
  const [right, setRight] = useState<number | null>(null)
  const [note, setNote] = useState('')
  const change = right === null ? 0 : right - debt
  return (
    <ActionDialog
      title={`Điều chỉnh nợ ${supplier.name}`}
      description="Dùng khi khai nợ cũ, hoặc sổ lệch với sổ của nhà cung cấp. Dòng cũ không mất."
      submitLabel="Ghi điều chỉnh"
      onClose={onClose}
      onSubmit={async () => {
        if (right === null) return 'Nhập số nợ đúng, hết nợ thì ghi 0'
        if (change === 0) return 'Số này đang đúng với sổ'
        if (!note.trim()) return 'Nhập lý do'
        await putDebtAdjustment(store.id, supplier.id, id, { amount: change, note: note.trim() })
        return undefined
      }}
    >
      <p className="flex items-center gap-2 text-muted-foreground tabular-nums">
        <ArrowRightLeft aria-hidden className="size-4" />
        Sổ đang ghi: {debtText(debt).toLowerCase()}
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
            placeholder="Ví dụ: ghi nhầm phiếu nhập"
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
