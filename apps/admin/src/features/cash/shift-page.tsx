import { Calculator, Clock, HandCoins, LockOpen, Printer, Wallet } from 'lucide-react'
import { useState } from 'react'
import {
  type CustomerMatch,
  type DrawerView,
  type MovementViewKind,
  putDebtPayment,
  putDrawer,
  putMovement,
  putShift,
  putShiftCount,
  type ShiftView,
  type StoreView,
  useGetMyShift,
  useListDrawers,
  useListSuppliers,
} from '@/api/generated/api'
import { ActionDialog } from '@/components/action-dialog'
import { IconTile } from '@/components/icon-tile'
import { LabeledField } from '@/components/labeled-field'
import { Meta } from '@/components/meta'
import { MoneyInput } from '@/components/money-input'
import { PageHeader } from '@/components/page-header'
import { LoadError, LoadingPage } from '@/components/page-states'
import { PickOne } from '@/components/pick-one'
import { Section } from '@/components/section'
import { SuggestInput } from '@/components/suggest-input'
import { TabsBar } from '@/components/tabs-bar'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { toast } from '@/components/ui/toast'
import { CustomerPick } from '@/features/customers/customer-pick'
import { usePrinting } from '@/features/printing/printing'
import { CashSlip } from '@/features/printing/slips'
import { formatDateTime, formatTime, formatVnd } from '@/lib/format'
import { useShopReasons } from '@/lib/reasons'
import { can, type Right } from '@/session/rights'
import { useRules } from '@/session/rules'
import { useTenant } from '@/session/tenant'
import { CASH_ICONS, CASH_KIND } from './approvals-page'
import { Deposits } from './deposits'
import { PrintShift } from './print-shift'
import { ShiftResult } from './shift-result'

type Kind = 'PAY_IN' | 'PAY_OUT' | 'SAFE_DROP'
type Asking = 'open' | 'count' | 'debt' | Kind | null

export const CASH_PARTS = ['shift', 'deposits'] as const
export type CashPart = (typeof CASH_PARTS)[number]

type Props = { store: StoreView; view: CashPart; onView: (view: CashPart) => void }

export function ShiftPage({ store, view: asked, onView }: Props) {
  const tenant = useTenant()
  const collects = can(tenant, 'SHIFT')
  const arranges = can(tenant, 'DRAWER')
  const deposits = can(tenant, 'DEPOSIT', 'DEPOSIT_KEEP')
  const mine = useGetMyShift(store.id)
  const drawers = useListDrawers(store.id)
  const [asking, setAsking] = useState<Asking>(null)
  const [closed, setClosed] = useState<ShiftView | null>(null)
  if (mine.isPending || drawers.isPending) return <LoadingPage />
  const failed = [mine, drawers].find((q) => q.isError && !q.data)
  if (failed) return <LoadError error={failed.error} retry={() => void failed.refetch()} />
  const shift = mine.data?.shift
  const usable = (drawers.data ?? []).filter((d) => d.active)
  const close = () => setAsking(null)
  const view = deposits ? asked : 'shift'

  return (
    <>
      <PageHeader
        title="Tiền và ca"
        detail={
          shift ? (
            <span className="flex items-center gap-x-3 whitespace-nowrap">
              <span className="min-w-0 truncate">
                <span className="sr-only">Bạn đang giữ </span>
                {shift.drawerName}
              </span>
              <Meta icon={Clock} label="từ">
                {formatDateTime(shift.openedAt)}
              </Meta>
            </span>
          ) : (
            collects && 'Mở ca rồi mới thu tiền được.'
          )
        }
        action={
          view === 'shift' &&
          (shift ? (
            <Button onClick={() => setAsking('count')}>
              <Calculator aria-hidden />
              Đóng ca
            </Button>
          ) : (
            collects &&
            usable.length > 0 && (
              <Button onClick={() => setAsking('open')}>
                <LockOpen aria-hidden />
                Mở ca
              </Button>
            )
          ))
        }
      />
      {deposits && (
        <TabsBar
          label="Phần của Tiền và ca"
          current={view}
          onChange={onView}
          tabs={[
            { key: 'shift', label: 'Ca' },
            { key: 'deposits', label: 'Tiền cọc' },
          ]}
        />
      )}
      {view === 'deposits' && <Deposits store={store} />}
      {view === 'shift' && (
        <div className={(shift || closed) && arranges ? 'split hug lg:grid lg:grid-cols-2' : ''}>
          <div className={arranges ? 'empty:hidden max-lg:border-b lg:border-r' : ''}>
            {closed && !shift && (
              <Section title="Ca vừa đóng">
                <ShiftResult shift={closed} />
                <PrintShift store={store} shift={closed} />
              </Section>
            )}
            {shift && (
              <Section
                title="Thu chi ngoài bán hàng"
                action={
                  <div className="grid w-full grid-cols-2 gap-2 sm:max-lg:grid-cols-4 xl:flex xl:w-auto">
                    {can(tenant, 'DEBT') && (
                      <Button
                        variant="secondary"
                        className="max-sm:px-2"
                        onClick={() => setAsking('debt')}
                      >
                        <HandCoins aria-hidden />
                        {CASH_KIND.DEBT_PAID}
                      </Button>
                    )}
                    {(can(tenant, 'CASH_MOVE')
                      ? (['PAY_IN', 'PAY_OUT', 'SAFE_DROP'] as const)
                      : []
                    ).map((kind) => {
                      const Icon = CASH_ICONS[kind]
                      return (
                        <Button
                          key={kind}
                          variant="secondary"
                          className="max-sm:px-2"
                          onClick={() => setAsking(kind)}
                        >
                          <Icon aria-hidden />
                          {CASH_KIND[kind]}
                        </Button>
                      )
                    })}
                  </div>
                }
              >
                <p className="flex items-center gap-3 py-3">
                  <IconTile icon={Wallet} />
                  <span>
                    <span className="block text-muted-foreground text-xs">Đầu ca có</span>
                    <span className="display text-lg tabular-nums">
                      {formatVnd(shift.openingCash)}
                    </span>
                  </span>
                </p>
                {shift.movements.length > 0 && (
                  <div className="border-t">
                    <Movements store={store} shift={shift} />
                  </div>
                )}
              </Section>
            )}
          </div>
          <div className="empty:hidden">
            {(arranges || (collects && usable.length === 0)) && (
              <Drawers store={store} drawers={drawers.data ?? []} mayEdit={arranges} />
            )}
          </div>
        </div>
      )}
      {asking === 'open' && <OpenShift store={store} drawers={usable} onClose={close} />}
      {asking === 'count' && shift && (
        <CountShift store={store} shift={shift} onClosed={setClosed} onClose={close} />
      )}
      {asking === 'debt' && shift && <CollectDebt store={store} shift={shift} onClose={close} />}
      {shift && asking && asking !== 'open' && asking !== 'count' && asking !== 'debt' && (
        <AddMovement store={store} shift={shift} kind={asking} onClose={close} />
      )}
    </>
  )
}

const MOVEMENT_STATUS = { PENDING: 'chờ duyệt', APPROVED: 'đã duyệt', REJECTED: 'bị từ chối' }

/** Khách đưa tiền rồi nên có hiệu lực ngay, không chờ duyệt. */
const DIRECT = new Set<MovementViewKind>(['DEBT_PAID', 'DEPOSIT_IN'])

const MAY_PRINT: Record<MovementViewKind, Right> = {
  PAY_IN: 'CASH_MOVE',
  PAY_OUT: 'CASH_MOVE',
  SAFE_DROP: 'CASH_MOVE',
  DEBT_PAID: 'DEBT',
  DEPOSIT_IN: 'DEPOSIT',
  DEPOSIT_OUT: 'DEPOSIT',
}

export function Movements({ store, shift }: { store: StoreView; shift: ShiftView }) {
  const tenant = useTenant()
  const printing = usePrinting()
  return (
    <ul className="divide-y">
      {shift.movements.map((m) => (
        <li key={m.id} className="flex items-center justify-between gap-3 py-2">
          <IconTile icon={CASH_ICONS[m.kind]} quiet={m.status === 'REJECTED'} />
          <span className="min-w-0 flex-1 break-words">
            <span className="line-clamp-2" title={m.customer ?? m.reason}>
              {m.customer ?? m.reason}
            </span>
            <span className="block text-foreground/80 text-xs">
              {CASH_KIND[m.kind]}, {formatTime(m.createdAt)}
              {!DIRECT.has(m.kind) && `, ${m.allowed ? 'khỏi duyệt' : MOVEMENT_STATUS[m.status]}`}
            </span>
          </span>
          <span className="shrink-0 font-medium tabular-nums">
            {m.kind === 'PAY_IN' || DIRECT.has(m.kind) ? '+' : '−'}
            {formatVnd(m.amount)}
          </span>
          {m.status !== 'REJECTED' && can(tenant, MAY_PRINT[m.kind]) && (
            <Button
              variant="ghost"
              size="icon"
              className="-ml-1 text-muted-foreground"
              title="In phiếu"
              disabled={printing.busy}
              onClick={() =>
                void printing.print({
                  store,
                  kind: 'CASH_MOVE',
                  documentId: m.id,
                  body: () => <CashSlip movement={m} shift={shift} />,
                })
              }
            >
              <Printer aria-hidden />
              <span className="sr-only">
                In phiếu {CASH_KIND[m.kind].toLowerCase()} lúc {formatTime(m.createdAt)}
              </span>
            </Button>
          )}
        </li>
      ))}
    </ul>
  )
}

const useRequestId = () => useState(() => crypto.randomUUID())[0]

function OpenShift(props: { store: StoreView; drawers: DrawerView[]; onClose: () => void }) {
  const { store, drawers, onClose } = props
  const id = useRequestId()
  const [drawerId, setDrawerId] = useState(drawers[0]?.id ?? '')
  const [cash, setCash] = useState<number | null>(null)
  return (
    <ActionDialog
      title="Mở ca"
      description="Đếm tiền đang có trong ngăn trước khi mở. Từ lúc này ngăn tiền do bạn giữ."
      submitLabel={cash === null ? 'Mở ca' : `Mở ca với ${formatVnd(cash)}`}
      onClose={onClose}
      onSubmit={async () => {
        if (cash === null) return 'Nhập số tiền đang có, không có thì ghi 0'
        await putShift(store.id, id, { drawerId, openingCash: cash })
        return undefined
      }}
    >
      <LabeledField label="Ngăn tiền" required>
        {(c) => (
          <PickOne
            {...c}
            value={drawerId}
            onChange={setDrawerId}
            options={drawers.map((d) => ({ value: d.id, label: d.name }))}
          />
        )}
      </LabeledField>
      <LabeledField label="Tiền đầu ca">
        {(c) => (
          <MoneyInput
            placeholder="Tiền lẻ đang có trong ngăn"
            {...c}
            value={cash}
            onChange={setCash}
          />
        )}
      </LabeledField>
    </ActionDialog>
  )
}

function CountShift(props: {
  store: StoreView
  shift: ShiftView
  onClosed: (shift: ShiftView) => void
  onClose: () => void
}) {
  const { store, shift, onClosed, onClose } = props
  const [counted, setCounted] = useState<number | null>(null)
  const [note, setNote] = useState('')
  return (
    <ActionDialog
      title={`Đóng ca ${shift.drawerName}`}
      description="Đếm hết tiền trong ngăn rồi nhập. Gửi xong mới thấy số hệ thống và không sửa được số đếm. Còn khoản chi hay nộp két chưa ghi thì ghi trước."
      submitLabel={counted === null ? 'Đóng ca' : `Đã đếm ${formatVnd(counted)}, đóng ca`}
      onClose={onClose}
      onSubmit={async () => {
        if (counted === null) return 'Nhập số tiền đếm được, không có thì ghi 0'
        onClosed(await putShiftCount(store.id, shift.id, { countedCash: counted, note }))
        return undefined
      }}
    >
      <LabeledField label="Tiền đếm được">
        {(c) => (
          <MoneyInput
            placeholder="Đếm xong rồi nhập"
            {...c}
            value={counted}
            onChange={setCounted}
          />
        )}
      </LabeledField>
      <LabeledField label="Ghi chú">
        {(c) => (
          <Input
            placeholder="Ví dụ: thiếu vì thối nhầm"
            {...c}
            value={note}
            maxLength={500}
            onChange={(e) => setNote(e.target.value)}
          />
        )}
      </LabeledField>
    </ActionDialog>
  )
}

const MOVEMENT_HELP: Record<Kind, string> = {
  PAY_IN: 'Tiền bỏ thêm vào ngăn không phải do bán hàng, ví dụ thêm tiền lẻ.',
  PAY_OUT: 'Tiền lấy ra để chi, ví dụ mua đá, trả tiền giao hàng.',
  SAFE_DROP: 'Tiền lấy khỏi ngăn cất vào két hoặc giao cho chủ.',
}

function AddMovement(props: {
  store: StoreView
  shift: ShiftView
  kind: Kind
  onClose: () => void
}) {
  const { store, shift, kind, onClose } = props
  const id = useRequestId()
  const [amount, setAmount] = useState<number | null>(null)
  const [reason, setReason] = useState('')
  const [supplierId, setSupplierId] = useState('')
  const suppliers = useListSuppliers(store.id, { query: { enabled: kind === 'PAY_OUT' } })
  const usable = suppliers.data?.filter((s) => s.active) ?? []
  const { pettyCash } = useRules(store.id)
  const reasons = useShopReasons('SPENDING')
  const approval =
    kind === 'PAY_OUT' && pettyCash > 0
      ? `Quá ${formatVnd(pettyCash)} hoặc quá tổng của ca thì chờ quản lý duyệt.`
      : 'Quản lý sẽ duyệt sau.'
  return (
    <ActionDialog
      title={CASH_KIND[kind]}
      description={`${MOVEMENT_HELP[kind]} ${approval}`}
      submitLabel={`Ghi ${CASH_KIND[kind].toLowerCase()} ${amount ? formatVnd(amount) : ''}`.trim()}
      onClose={onClose}
      onSubmit={async () => {
        if (!amount) return 'Nhập số tiền'
        if (!reason.trim()) return 'Nhập lý do'
        await putMovement(store.id, shift.id, id, {
          kind,
          amount,
          reason,
          supplierId: supplierId || null,
        })
        return undefined
      }}
    >
      <LabeledField label="Số tiền" required>
        {(c) => <MoneyInput {...c} value={amount} onChange={setAmount} />}
      </LabeledField>
      {usable.length > 0 && (
        <LabeledField label="Trả cho" hint={supplierId ? 'Duyệt xong thì trừ vào nợ.' : undefined}>
          {(c) => (
            <PickOne
              {...c}
              value={supplierId}
              onChange={(next) => {
                setSupplierId(next)
                if (next && !reason) setReason('Trả tiền hàng')
              }}
              options={[
                { value: '', label: 'Không phải nhà cung cấp' },
                ...usable.map((s) => ({ value: s.id, label: s.name, group: 'Nhà cung cấp' })),
              ]}
            />
          )}
        </LabeledField>
      )}
      <LabeledField label="Lý do" required>
        {(c) => (
          <SuggestInput
            placeholder="Ví dụ: mua đá"
            {...c}
            value={reason}
            maxLength={200}
            suggestions={kind === 'PAY_OUT' ? reasons : []}
            onChange={setReason}
          />
        )}
      </LabeledField>
    </ActionDialog>
  )
}

/** Khách trả nợ bằng tiền mặt: vào ngăn tiền ngay, không chờ duyệt, không phải doanh thu. */
function CollectDebt(props: { store: StoreView; shift: ShiftView; onClose: () => void }) {
  const { store, shift, onClose } = props
  const id = useRequestId()
  const [customer, setCustomer] = useState<CustomerMatch | null>(null)
  const [amount, setAmount] = useState<number | null>(null)
  return (
    <ActionDialog
      title="Thu nợ"
      submitLabel={amount && customer ? `Đã nhận ${formatVnd(amount)} tiền mặt` : 'Thu nợ'}
      onClose={onClose}
      onSubmit={async () => {
        if (!customer) return 'Chọn khách trả nợ'
        if (!amount) return 'Nhập số tiền'
        if (amount > customer.debt) return `Khách chỉ nợ ${formatVnd(customer.debt)}`
        await putDebtPayment(store.id, shift.id, id, { customerId: customer.id, amount })
        toast.add({ type: 'success', title: `Đã thu nợ ${formatVnd(amount)}` })
        return undefined
      }}
    >
      <CustomerPick
        figure="debt"
        value={customer}
        onChange={(next) => {
          setCustomer(next)
          setAmount(next?.debt || null)
        }}
      />
      {customer && (
        <LabeledField
          label="Số tiền khách trả"
          required
          hint={
            amount && amount < customer.debt
              ? `Còn nợ ${formatVnd(customer.debt - amount)}`
              : undefined
          }
        >
          {(c) => <MoneyInput {...c} value={amount} onChange={setAmount} />}
        </LabeledField>
      )}
    </ActionDialog>
  )
}

function Drawers(props: { store: StoreView; drawers: DrawerView[]; mayEdit: boolean }) {
  const { store, drawers, mayEdit } = props
  const [editing, setEditing] = useState<DrawerView | null>(null)
  const fresh = (): DrawerView => ({ id: crypto.randomUUID(), name: '', active: true })
  return (
    <Section
      title="Ngăn tiền"
      action={
        mayEdit && (
          <Button variant="secondary" onClick={() => setEditing(fresh())}>
            Thêm ngăn tiền
          </Button>
        )
      }
    >
      {drawers.length === 0 && (
        <p className="py-3 text-muted-foreground">
          {mayEdit
            ? 'Thêm ngăn tiền đầu tiên, ví dụ "Quầy chính", rồi mới mở ca được.'
            : 'Chưa có ngăn tiền nào. Nhờ quản lý thêm.'}
        </p>
      )}
      <ul className="divide-y">
        {drawers.map((d) => (
          <li key={d.id} className="flex min-h-12 items-center justify-between gap-3 py-1.5">
            <span className="min-w-0 break-words">
              {d.name}
              {!d.active && <span className="text-muted-foreground"> · đã tắt</span>}
            </span>
            {mayEdit && (
              <Button variant="secondary" onClick={() => setEditing(d)}>
                Sửa<span className="sr-only"> {d.name}</span>
              </Button>
            )}
          </li>
        ))}
      </ul>
      {editing && <DrawerDialog store={store} drawer={editing} onClose={() => setEditing(null)} />}
    </Section>
  )
}

function DrawerDialog(props: { store: StoreView; drawer: DrawerView; onClose: () => void }) {
  const { store, drawer, onClose } = props
  const [name, setName] = useState(drawer.name)
  const [active, setActive] = useState(drawer.active)
  return (
    <ActionDialog
      title={drawer.name ? 'Sửa ngăn tiền' : 'Thêm ngăn tiền'}
      submitLabel="Lưu ngăn tiền"
      onClose={onClose}
      onSubmit={async () => {
        if (!name.trim()) return 'Nhập tên ngăn tiền'
        await putDrawer(store.id, drawer.id, { ...drawer, name, active })
        return undefined
      }}
    >
      <LabeledField label="Tên ngăn tiền" hint="Ví dụ: Quầy chính">
        {(c) => (
          <Input
            placeholder="Ví dụ: Quầy bar"
            {...c}
            value={name}
            maxLength={50}
            onChange={(e) => setName(e.target.value)}
          />
        )}
      </LabeledField>
      {drawer.name && (
        <label className="flex min-h-9 items-center gap-2.5">
          <input
            type="checkbox"
            className="size-4 accent-primary"
            checked={active}
            onChange={(e) => setActive(e.target.checked)}
          />
          Đang dùng
        </label>
      )}
    </ActionDialog>
  )
}
