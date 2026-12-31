import { Link } from '@tanstack/react-router'
import {
  CalendarX2,
  ChevronDown,
  Clock,
  Coins,
  Hourglass,
  type LucideIcon,
  Scale,
  Sparkles,
  Undo2,
  User,
} from 'lucide-react'
import { useState } from 'react'
import {
  type CustomerView,
  type PointEntryView,
  type PointEntryViewKind,
  putPointAdjustment,
  type StoreView,
  useGetPointEntryFormula,
} from '@/api/generated/api'
import { ActionDialog } from '@/components/action-dialog'
import { ChoiceGrid } from '@/components/choice-grid'
import { IconTile } from '@/components/icon-tile'
import { LabeledField } from '@/components/labeled-field'
import { Meta } from '@/components/meta'
import { MoneyInput } from '@/components/money-input'
import { OlderRows } from '@/components/older-rows'
import { LoadError, LoadingPage } from '@/components/page-states'
import { Paged } from '@/components/pager'
import { StatusPill } from '@/components/status-pill'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { FormulaLines } from '@/features/offers/formula-result'
import { formatDateTime, formatDay, formatDigits, formatVnd } from '@/lib/format'
import { pointsText } from '@/lib/points'
import { say } from '@/lib/wording'
import { useTenant } from '@/session/tenant'
import { useMemberLedger } from './ledgers'

/** Đang có bao nhiêu điểm, ở hạng nào, còn bao xa tới hạng sau. */
export function PointsHead({ customerId }: { customerId: string }) {
  const standing = useMemberLedger(customerId).first?.standing
  if (!standing) return null
  const { points, expiring, spent, tier, next } = standing
  return (
    <>
      <p className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <span className="display text-2xl tabular-nums">{pointsText(points)}</span>
        <StatusPill tone="busy">{tier.name}</StatusPill>
        {expiring > 0 && (
          <StatusPill tone="attention" icon={Hourglass}>
            {formatDigits(expiring)} sắp hết hạn
          </StatusPill>
        )}
      </p>
      {next && (
        <>
          <progress
            aria-label={`Đường tới hạng ${next.name}`}
            className="bar"
            max={next.minSpent - tier.minSpent}
            value={Math.max(0, spent - tier.minSpent)}
          />
          <p className="text-muted-foreground text-xs tabular-nums">
            Mua thêm {formatVnd(next.minSpent - spent)} để lên {next.name}
          </p>
        </>
      )}
    </>
  )
}

const ENTRY: Record<PointEntryViewKind, { label: string; icon: LucideIcon }> = {
  EARNED: { label: 'Tích điểm', icon: Sparkles },
  USED: { label: 'Dùng điểm', icon: Coins },
  GIVEN_BACK: { label: 'Trả lại điểm', icon: Undo2 },
  TAKEN_BACK: { label: 'Thu lại do hoàn tiền', icon: Undo2 },
  EXPIRED: { label: 'Hết hạn', icon: CalendarX2 },
  ADJUSTED: { label: 'Điều chỉnh', icon: Scale },
}

export function PointsBook({ store, customerId }: { store: StoreView; customerId: string }) {
  const { query, first, rows: entries } = useMemberLedger(customerId)
  if (query.isPending) return <LoadingPage shape="rows" />
  if (!first || !entries) {
    return <LoadError error={query.error} retry={() => void query.refetch()} />
  }
  if (entries.length === 0) {
    return (
      <p className="py-4 text-muted-foreground">
        {first.enabled
          ? 'Chưa có điểm. Gắn khách vào bill trước khi thu đủ tiền.'
          : say('Quán chưa bật tích điểm.')}
      </p>
    )
  }
  return (
    <>
      <Paged rows={entries} label="sổ điểm" inset>
        {(rows) => (
          <ul className="divide-y">
            {rows.map((e) => (
              <Entry key={e.id} store={store} customerId={customerId} entry={e} />
            ))}
          </ul>
        )}
      </Paged>
      <OlderRows query={query} loaded={entries.length} inset />
    </>
  )
}

type EntryProps = { store: StoreView; customerId: string; entry: PointEntryView }

function Entry({ store, customerId, entry: e }: EntryProps) {
  const tenant = useTenant()
  const [open, setOpen] = useState(false)
  // Quản lý một chi nhánh không xem được đơn của chi nhánh khác.
  const explained = e.explained && (tenant.role === 'OWNER' || e.store === store.name)
  const { label, icon } = ENTRY[e.kind]
  return (
    <li className="grid grid-cols-[auto_minmax(0,1fr)_auto] gap-x-3 py-2.5">
      <span className="row-span-2 self-center">
        <IconTile icon={icon} quiet={e.points < 0} />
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
      <span className={`text-right font-medium tabular-nums ${e.points > 0 ? 'text-primary' : ''}`}>
        {e.points > 0 ? '+' : '−'}
        {formatDigits(Math.abs(e.points))}
      </span>
      <span className="flex flex-wrap gap-x-3 text-muted-foreground text-xs">
        <Meta icon={Clock} label="lúc">
          {formatDateTime(e.at)}
        </Meta>
        {e.kind !== 'EXPIRED' && (
          <Meta icon={User} label="bởi">
            {e.actor}
          </Meta>
        )}
      </span>
      <span className="text-right text-muted-foreground text-xs tabular-nums">
        {e.points > 0 && e.expiresOn && `hạn ${formatDay(e.expiresOn)}`}
      </span>
      {explained && (
        <div className="col-span-2 col-start-2">
          <Button
            variant="ghost"
            size="sm"
            className="-ml-2.5 text-primary"
            aria-expanded={open}
            aria-label={`Cách tính điểm ${e.orderLabel ?? ''}`}
            onClick={() => setOpen(!open)}
          >
            Cách tính
            <ChevronDown aria-hidden className={open ? 'rotate-180' : ''} />
          </Button>
          {open && <Why customerId={customerId} entryId={e.id} />}
        </div>
      )}
    </li>
  )
}

function Why({ customerId, entryId }: { customerId: string; entryId: number }) {
  const why = useGetPointEntryFormula(customerId, entryId)
  if (why.data) return <FormulaLines result={why.data} />
  if (why.isError) return <LoadError error={why.error} retry={() => void why.refetch()} />
  return <LoadingPage shape="rows" />
}

const WAYS = [
  { value: 'ADD', label: 'Cộng thêm' },
  { value: 'TAKE', label: 'Trừ bớt' },
] as const

export function AdjustPoints({
  customer,
  onClose,
}: {
  customer: CustomerView
  onClose: () => void
}) {
  const [id] = useState(() => crypto.randomUUID())
  const [way, setWay] = useState<'ADD' | 'TAKE'>('ADD')
  const [points, setPoints] = useState<number | null>(null)
  const [note, setNote] = useState('')
  return (
    <ActionDialog
      title={`Điểm của ${customer.name}`}
      description="Dùng khi chuyển điểm từ thẻ cũ, hoặc sửa chỗ tích nhầm."
      submitLabel={`${way === 'ADD' ? 'Cộng' : 'Trừ'} ${pointsText(points ?? 0)}`}
      onClose={onClose}
      onSubmit={async () => {
        if (!points) return 'Nhập số điểm'
        if (!note.trim()) return 'Nhập lý do'
        await putPointAdjustment(customer.id, id, {
          points: way === 'ADD' ? points : -points,
          note: note.trim(),
        })
        return undefined
      }}
    >
      <ChoiceGrid legend="Việc cần làm" options={[...WAYS]} value={way} onChange={setWay} />
      <LabeledField label="Số điểm" required hint="1 điểm bằng 1 đồng">
        {(c) => (
          <MoneyInput placeholder="Số điểm đúng" {...c} value={points} onChange={setPoints} />
        )}
      </LabeledField>
      <LabeledField label="Lý do" required>
        {(c) => (
          <Input
            placeholder="Ví dụ: cộng thiếu bill sáng nay"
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
