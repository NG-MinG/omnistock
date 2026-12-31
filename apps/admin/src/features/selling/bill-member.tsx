import { Coins, Hourglass, UserPlus, X } from 'lucide-react'
import { useState } from 'react'
import {
  type BillLoyalty,
  type OrderView,
  putBillMember,
  putBillPoints,
  putBillVoucher,
  type StoreView,
} from '@/api/generated/api'
import { ActionDialog } from '@/components/action-dialog'
import { LabeledField } from '@/components/labeled-field'
import { MoneyInput } from '@/components/money-input'
import { PersonIcon } from '@/components/person'
import { StatusPill } from '@/components/status-pill'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { toast } from '@/components/ui/toast'
import { CustomerDialog } from '@/features/customers/customer-dialog'
import { formatDigits } from '@/lib/format'
import { cleanCode, pointsText } from '@/lib/points'
import { useAction } from '@/lib/use-action'

/** Điểm chỉ dùng theo nghìn, như tiền lẻ nhỏ nhất ở quầy. */
const STEP = 1000

type Props = { store: StoreView; order: OrderView; onClose: () => void }

/** Khách của bill, ngay trên phần tổng: đang có bao nhiêu điểm và bill này được thêm bao nhiêu. */
export function BillMember(props: {
  store: StoreView
  order: OrderView
  loyalty: BillLoyalty
  open: boolean
  onPick: () => void
}) {
  const { store, order, loyalty, open, onPick } = props
  const { run, busy } = useAction()
  const [spending, setSpending] = useState(false)
  const { member } = loyalty
  if (!member) {
    return (
      <Button variant="secondary" className="mb-4 w-full" onClick={onPick}>
        <UserPlus aria-hidden />
        Khách tích điểm
      </Button>
    )
  }
  const { points, tier } = member.standing
  const usable = Math.min(points, member.mostUse, order.due)
  const most = Math.floor(usable / STEP) * STEP
  const using = order.discounts.some((d) => d.kind === 'POINTS')
  const gained = open ? member.earning : (member.earned ?? 0)
  const late = open && member.overdue && points >= member.leastUse
  const spendable = open && !member.overdue && !using && most >= member.leastUse
  return (
    <section aria-label="Khách của bill" className="mb-3 border-b pb-3">
      <div className="flex items-center gap-3">
        <PersonIcon name={member.name} />
        <div className="min-w-0 flex-1">
          <p className="truncate font-medium" title={member.name}>
            {member.name}
          </p>
          {(loyalty.enabled || points !== 0) && (
            <p className="truncate text-muted-foreground text-xs tabular-nums">
              {tier.name}, {pointsText(points)}
            </p>
          )}
        </div>
        {open && !order.priceGroup && (
          <Button
            variant="ghost"
            size="icon"
            title="Bỏ khách khỏi bill"
            className="text-muted-foreground"
            disabled={busy}
            onClick={() =>
              run('Chưa bỏ được khách', () =>
                putBillMember(store.id, order.id, { customerId: null }),
              )
            }
          >
            <X aria-hidden />
            <span className="sr-only">Bỏ {member.name} khỏi bill</span>
          </Button>
        )}
      </div>
      {(gained > 0 || late || spendable) && (
        <div className="flex min-h-10 flex-wrap items-center justify-between gap-2 pt-2">
          <span className="text-primary tabular-nums">
            {gained > 0 &&
              (open ? `Bill này được khoảng ${pointsText(gained)}` : `+${pointsText(gained)}`)}
          </span>
          {late && (
            <StatusPill tone="attention" icon={Hourglass}>
              Nợ quá hạn, chưa dùng điểm được
            </StatusPill>
          )}
          {spendable && (
            <Button variant="secondary" onClick={() => setSpending(true)}>
              <Coins aria-hidden />
              Dùng điểm
            </Button>
          )}
        </div>
      )}
      {spending && (
        <PointsDialog
          store={store}
          order={order}
          points={points}
          most={most}
          least={member.leastUse}
          phone={member.phone ?? ''}
          onClose={() => setSpending(false)}
        />
      )}
    </section>
  )
}

/** Dòng cuối phiếu tạm tính, để khách thấy mình được gì. */
export function memberLine({ enabled, member }: BillLoyalty): string | undefined {
  if (!enabled || !member) return undefined
  const gained = member.earned ?? member.earning
  return `Khách ${member.name}: có ${pointsText(member.standing.points)}, bill này tích ${formatDigits(gained)}`
}

export function MemberDialog({ store, order, onClose }: Props) {
  return (
    <CustomerDialog
      title={`Khách của ${order.label}`}
      submitLabel="Gắn vào bill"
      addLabel="Thêm và gắn vào bill"
      onClose={onClose}
      onChosen={(customer) => putBillMember(store.id, order.id, { customerId: customer.id })}
    />
  )
}

function announce(what: string, waiting: boolean) {
  toast.add(
    waiting
      ? { type: 'info', title: `${what}: chờ duyệt`, description: 'Tổng tiền chưa đổi.' }
      : { type: 'success', title: `${what}: đã trừ vào bill` },
  )
}

function PointsDialog(
  props: Props & { points: number; most: number; least: number; phone: string },
) {
  const { store, order, points, most, least, onClose } = props
  const [id] = useState(() => crypto.randomUUID())
  const [use, setUse] = useState<number | null>(most)
  const [phone, setPhone] = useState('')
  const label = `Dùng ${pointsText(use ?? 0)}`
  return (
    <ActionDialog
      title="Dùng điểm"
      description={
        order.billPrints > 0 ? 'Đã in tạm tính nên cần người khác duyệt.' : '1 điểm trừ 1 đồng.'
      }
      submitLabel={label}
      onClose={onClose}
      onSubmit={async () => {
        if (!use) return 'Nhập số điểm'
        if (use % STEP !== 0) return 'Dùng điểm theo nghìn: 1.000, 2.000…'
        if (use < least) return `Mỗi lần dùng ít nhất ${pointsText(least)}`
        if (!phone.trim()) return 'Nhập số điện thoại khách đọc'
        const { waiting } = await putBillPoints(store.id, order.id, id, {
          points: use,
          phone: phone.trim(),
        })
        announce(label, waiting)
        return undefined
      }}
    >
      <LabeledField
        label="Trừ vào bill"
        required
        hint={`Khách có ${pointsText(points)}, bill này dùng được ${formatDigits(most)}`}
      >
        {(c) => (
          <MoneyInput placeholder="Số tiền trừ bằng điểm" {...c} value={use} onChange={setUse} />
        )}
      </LabeledField>
      <LabeledField
        label="Số điện thoại khách đọc"
        required
        hint={props.phone && `Đủ cả số, đuôi ${props.phone.replace(/\D/g, '')}`}
      >
        {(c) => (
          <Input
            placeholder="0901 234 567"
            {...c}
            type="tel"
            autoComplete="off"
            maxLength={20}
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
          />
        )}
      </LabeledField>
    </ActionDialog>
  )
}

export function VoucherDialog({ store, order, onClose }: Props) {
  const [id] = useState(() => crypto.randomUUID())
  const [code, setCode] = useState('')
  return (
    <ActionDialog
      title={`Nhập voucher ${order.label}`}
      {...(order.billPrints > 0 && {
        description: 'Đã in tạm tính nên cần người khác duyệt.',
      })}
      submitLabel="Dùng voucher"
      onClose={onClose}
      onSubmit={async () => {
        if (code.length < 3) return 'Nhập mã trên voucher'
        const { waiting } = await putBillVoucher(store.id, order.id, id, { code })
        announce(`Voucher ${code}`, waiting)
        return undefined
      }}
    >
      <LabeledField label="Mã voucher" required>
        {(c) => (
          <Input
            placeholder="TET10"
            {...c}
            autoComplete="off"
            autoCapitalize="characters"
            spellCheck={false}
            maxLength={20}
            className="font-medium uppercase tracking-wider"
            value={code}
            onChange={(e) => setCode(cleanCode(e.target.value))}
          />
        )}
      </LabeledField>
    </ActionDialog>
  )
}
