import { Ban, CircleCheckBig } from 'lucide-react'
import { useState } from 'react'
import {
  type PayoutView,
  putChannelPayoutReversal,
  type StoreView,
  useListChannelPayouts,
} from '@/api/generated/api'
import { ActionDialog } from '@/components/action-dialog'
import { ChannelMark } from '@/components/channel-mark'
import { type Column, DataTable } from '@/components/data-table'
import { EmptyState } from '@/components/empty-state'
import { Figure, Figures } from '@/components/figures'
import { LabeledField } from '@/components/labeled-field'
import { ListToolbar, NothingFound } from '@/components/list-toolbar'
import { LoadError, LoadingPage } from '@/components/page-states'
import { StatusPill } from '@/components/status-pill'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import type { Period } from '@/features/reports/period'
import { holderOf } from '@/lib/channels'
import { formatDay, formatDigits, formatVnd, searchKey } from '@/lib/format'
import { feePercent } from './owed-orders'

export function Payouts({ store, period }: { store: StoreView; period: Period }) {
  const payouts = useListChannelPayouts(store.id, period, {
    query: { placeholderData: (before) => before },
  })
  const [find, setFind] = useState('')
  const [reversing, setReversing] = useState<PayoutView | null>(null)
  if (payouts.isPending) return <LoadingPage shape="figures" />
  if (!payouts.data) {
    return <LoadError error={payouts.error} retry={() => void payouts.refetch()} />
  }
  if (payouts.data.length === 0) {
    return <EmptyState icon={CircleCheckBig} title="Chưa đối soát lần nào trong khoảng này." />
  }
  // Lần đã hủy vẫn hiện nhưng không cộng.
  const valid = payouts.data.filter((p) => !p.reversedBy)
  const sum = (of: (p: PayoutView) => number) => valid.reduce((total, p) => total + of(p), 0)
  const [owed, received] = [sum((p) => p.owed), sum((p) => p.received)]
  const shown = payouts.data.filter((p) =>
    [holderOf(p).label, p.note ?? '', p.createdBy].some((t) =>
      searchKey(t).includes(searchKey(find.trim())),
    ),
  )
  const cut = (p: PayoutView) => (p.reversedBy ? 'text-muted-foreground line-through' : '')
  const columns: Column<PayoutView>[] = [
    {
      key: 'channel',
      label: 'Bên trả',
      sort: (p) => holderOf(p).label,
      cell: (p) => <Name payout={p} />,
    },
    {
      key: 'paidOn',
      label: 'Nhận ngày',
      sort: (p) => p.paidOn,
      cell: (p) => <span className="tabular-nums">{formatDay(p.paidOn)}</span>,
    },
    {
      key: 'orders',
      label: 'Đơn',
      number: true,
      sort: (p) => p.orders,
      cell: (p) => formatDigits(p.orders),
    },
    {
      key: 'by',
      label: 'Người ghi',
      extra: true,
      cell: (p) => <span className="block max-w-28 truncate">{p.createdBy}</span>,
    },
    {
      key: 'owed',
      label: 'Phải trả',
      number: true,
      sort: (p) => p.owed,
      cell: (p) => <span className={cut(p)}>{formatVnd(p.owed)}</span>,
    },
    {
      key: 'fee',
      label: 'Giữ lại',
      number: true,
      sort: (p) => p.fee,
      cell: (p) => <span className={cut(p)}>{formatVnd(p.fee)}</span>,
    },
    {
      key: 'received',
      label: 'Thực nhận',
      number: true,
      sort: (p) => p.received,
      cell: (p) => <span className={`font-medium ${cut(p)}`}>{formatVnd(p.received)}</span>,
    },
    { key: 'reverse', label: 'Hủy', action: true, cell: (p) => reverse(p) },
  ]
  const reverse = (p: PayoutView) =>
    !p.reversedBy && (
      <Button variant="ghost" onClick={() => setReversing(p)}>
        Hủy
        <span className="sr-only">
          {' '}
          đối soát {holderOf(p).label} {formatDay(p.paidOn)}
        </span>
      </Button>
    )
  return (
    <>
      <Figures>
        <Figure label="Thực nhận" main>
          {formatVnd(received)}
        </Figure>
        <Figure label="Họ giữ lại">{formatVnd(owed - received)}</Figure>
        <Figure label="Phần giữ">{String(feePercent(owed, received)).replace('.', ',')}%</Figure>
        <Figure label="Đơn">{formatDigits(sum((p) => p.orders))}</Figure>
      </Figures>
      <ListToolbar
        total={payouts.data.length}
        search={{ label: 'Tìm bên trả, ghi chú', value: find, onChange: setFind }}
      />
      {shown.length === 0 ? (
        <NothingFound onClear={() => setFind('')} />
      ) : (
        <DataTable
          filter={find}
          label="Các lần đối soát"
          columns={columns}
          groups={[{ key: 'all', title: 'Các lần đối soát', rows: shown }]}
          phone={(p) => (
            <div className="flex items-center gap-3">
              <span className="min-w-0 flex-1">
                <Name payout={p} />
              </span>
              <span className="grid shrink-0 justify-items-end tabular-nums">
                <span className={`font-medium ${cut(p)}`}>{formatVnd(p.received)}</span>
                <span className="text-muted-foreground text-xs">{formatDay(p.paidOn)}</span>
              </span>
              {reverse(p)}
            </div>
          )}
        />
      )}
      {reversing && (
        <ReverseDialog store={store} payout={reversing} onClose={() => setReversing(null)} />
      )}
    </>
  )
}

function Name({ payout: p }: { payout: PayoutView }) {
  const { label, icon, mark, logo } = holderOf(p)
  const under = p.reversedFor ?? p.note
  return (
    <span className="flex max-w-64 items-center gap-2.5">
      <ChannelMark icon={icon} mark={mark} logo={logo} quiet={!!p.reversedBy} />
      <span className="min-w-0">
        <span className="flex items-center gap-2 font-medium">
          <span className="truncate" title={label}>
            {label}
          </span>
          {p.reversedBy && (
            <StatusPill tone="gone" icon={Ban}>
              Đã hủy
            </StatusPill>
          )}
        </span>
        {under && (
          <span className="block truncate text-muted-foreground text-xs" title={under}>
            {under}
          </span>
        )}
      </span>
    </span>
  )
}

function ReverseDialog(props: { store: StoreView; payout: PayoutView; onClose: () => void }) {
  const { store, payout: p, onClose } = props
  const [reason, setReason] = useState('')
  return (
    <ActionDialog
      title={`Hủy đối soát ${holderOf(p).label}`}
      description={`${formatDigits(p.orders)} đơn quay lại phần đang giữ tiền. Lần này vẫn nằm trong sổ, ghi rõ ai hủy.`}
      submitLabel={`Hủy ${formatVnd(p.received)}`}
      onClose={onClose}
      onSubmit={async () => {
        if (!reason.trim()) return 'Nhập lý do'
        await putChannelPayoutReversal(store.id, p.id, { reason: reason.trim() })
        return undefined
      }}
    >
      <LabeledField label="Lý do" required>
        {(c) => (
          <Input
            placeholder="Ví dụ: chọn nhầm đơn"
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
