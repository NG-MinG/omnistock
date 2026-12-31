import {
  ArrowUpFromLine,
  CalendarClock,
  HandCoins,
  Hourglass,
  Landmark,
  type LucideIcon,
  ReceiptText,
  Undo2,
  Wallet,
} from 'lucide-react'
import { useState } from 'react'
import {
  type DepositLineKind,
  type DepositView,
  type StoreView,
  useListDeposits,
} from '@/api/generated/api'
import { type Column, DataTable, ROW_LINK } from '@/components/data-table'
import { EmptyState } from '@/components/empty-state'
import { IconTile } from '@/components/icon-tile'
import { ListToolbar, NothingFound } from '@/components/list-toolbar'
import { MoreMenu } from '@/components/more-menu'
import { LoadError, LoadingPage } from '@/components/page-states'
import { StatusPill, type Tone } from '@/components/status-pill'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { formatDateTime, formatVnd, searchKey } from '@/lib/format'
import { can } from '@/session/rights'
import { useTenant } from '@/session/tenant'
import { KeepDeposit, ReturnDeposit, TakeDeposit } from './deposit-dialogs'

const STEPS: Record<DepositLineKind, { label: string; icon: LucideIcon; tone: Tone }> = {
  TAKEN: { label: 'Nhận cọc', icon: HandCoins, tone: 'plain' },
  USED: { label: 'Trừ vào bill', icon: ReceiptText, tone: 'busy' },
  RETURNED: { label: 'Trả khách', icon: ArrowUpFromLine, tone: 'plain' },
  RESTORED: { label: 'Không duyệt trả', icon: Undo2, tone: 'plain' },
  KEPT: { label: 'Cửa hàng giữ', icon: Landmark, tone: 'gone' },
}

type Show = 'ALL' | 'HELD' | 'WAITING' | 'DONE'
const isWaiting = (d: DepositView) => d.waiting > 0
const isDone = (d: DepositView) => d.left === 0 && d.waiting === 0
const FILTERS: { key: Show; label: string; test: (d: DepositView) => boolean }[] = [
  { key: 'ALL', label: 'Tất cả', test: () => true },
  { key: 'HELD', label: 'Đang giữ', test: (d) => d.left > 0 },
  { key: 'WAITING', label: 'Chờ duyệt trả', test: isWaiting },
  { key: 'DONE', label: 'Đã xong', test: isDone },
]

type Open = { what: 'new' } | { what: 'see' | 'return' | 'keep'; deposit: DepositView }

/** Tiền khách đang gửi cửa hàng. Khoản đã xong còn hiện 30 ngày rồi bị xóa tên. */
export function Deposits({ store }: { store: StoreView }) {
  const tenant = useTenant()
  const deposits = useListDeposits(store.id, { query: { refetchInterval: 30_000 } })
  const [open, setOpen] = useState<Open | null>(null)
  const [show, setShow] = useState<Show>('ALL')
  const [find, setFind] = useState('')
  const close = () => setOpen(null)
  if (deposits.isPending) return <LoadingPage shape="rows" />
  if (!deposits.data) {
    return <LoadError error={deposits.error} retry={() => void deposits.refetch()} />
  }
  const all = deposits.data
  const key = searchKey(find.trim())
  const rows = all
    .filter(FILTERS.find((f) => f.key === show)?.test ?? (() => true))
    .filter((d) =>
      [d.guestName, d.phone ?? '', d.note ?? ''].some((t) => searchKey(t).includes(key)),
    )
  const held = all.reduce((sum, d) => sum + d.left, 0)

  const name = (d: DepositView) => (
    <button
      type="button"
      className={ROW_LINK}
      title={d.guestName}
      onClick={() => setOpen({ what: 'see', deposit: d })}
    >
      {d.guestName}
    </button>
  )
  const state = (d: DepositView) => {
    if (isWaiting(d)) {
      return (
        <StatusPill tone="attention" icon={Hourglass}>
          Chờ duyệt
        </StatusPill>
      )
    }
    const last = isDone(d) && d.lines.at(-1)
    if (!last) return null
    const { label, icon, tone } = STEPS[last.kind]
    return (
      <StatusPill tone={tone} icon={icon}>
        {label}
      </StatusPill>
    )
  }
  const act = (d: DepositView) =>
    d.left > 0 && (
      <span className="relative flex shrink-0 items-center justify-end gap-1.5">
        <MoreMenu
          label={`Việc khác của ${d.guestName}`}
          items={[
            ...(can(tenant, 'DEPOSIT')
              ? [
                  {
                    label: 'Trả lại khách',
                    icon: ArrowUpFromLine,
                    onClick: () => setOpen({ what: 'return', deposit: d }),
                  },
                ]
              : []),
            ...(can(tenant, 'DEPOSIT_KEEP')
              ? [
                  {
                    label: 'Giữ cọc',
                    icon: Landmark,
                    onClick: () => setOpen({ what: 'keep', deposit: d }),
                  },
                ]
              : []),
          ]}
        />
      </span>
    )
  const columns: Column<DepositView>[] = [
    {
      key: 'guest',
      label: 'Khách',
      sort: (d) => d.guestName,
      cell: (d) => (
        <span className="block max-w-64">
          {name(d)}
          {d.note && (
            <span className="block truncate text-muted-foreground text-xs" title={d.note}>
              {d.note}
            </span>
          )}
        </span>
      ),
    },
    {
      key: 'phone',
      label: 'Điện thoại',
      extra: true,
      cell: (d) => <span className="tabular-nums">{d.phone}</span>,
    },
    {
      key: 'at',
      label: 'Nhận lúc',
      sort: (d) => d.takenAt,
      cell: (d) => <span className="tabular-nums">{formatDateTime(d.takenAt)}</span>,
    },
    { key: 'state', label: 'Trạng thái', cell: state },
    {
      key: 'amount',
      label: 'Đã cọc',
      number: true,
      sort: (d) => d.amount,
      cell: (d) => formatVnd(d.amount),
    },
    {
      key: 'left',
      label: 'Còn giữ',
      number: true,
      sort: (d) => d.left,
      cell: (d) => <span className="font-medium">{formatVnd(d.left)}</span>,
    },
    { key: 'act', label: 'Việc', action: true, cell: act },
  ]
  const take = can(tenant, 'DEPOSIT') && (
    <Button onClick={() => setOpen({ what: 'new' })}>
      <HandCoins aria-hidden className="max-md:hidden" />
      Nhận cọc
    </Button>
  )
  return (
    <>
      {all.length === 0 ? (
        <EmptyState icon={HandCoins} title="Chưa giữ cọc của ai." action={take} />
      ) : (
        <ListToolbar
          total={all.length}
          search={{ label: 'Tìm tên, số điện thoại', value: find, onChange: setFind }}
          filters={FILTERS.map((f) => ({ ...f, count: all.filter(f.test).length }))}
          filter={show}
          onFilter={setShow}
          action={take}
        />
      )}
      {all.length > 0 && rows.length === 0 && (
        <NothingFound
          onClear={() => {
            setFind('')
            setShow('ALL')
          }}
        />
      )}
      {rows.length > 0 && (
        <DataTable
          label="Tiền cọc"
          named
          filter={`${show}${find}`}
          columns={columns}
          groups={[
            {
              key: 'held',
              title: 'Đang giữ',
              icon: Wallet,
              badge: <span className="font-medium tabular-nums">{formatVnd(held)}</span>,
              rows: rows.filter((d) => !isDone(d)),
            },
            {
              key: 'done',
              title: 'Đã xong',
              icon: ReceiptText,
              rows: rows.filter(isDone),
            },
          ].filter((g) => g.rows.length > 0)}
          phone={(d) => (
            <div className="flex items-center gap-3">
              <span className="min-w-0 flex-1">
                {name(d)}
                <span className="block truncate text-muted-foreground text-xs">
                  {d.note ?? formatDateTime(d.takenAt)}
                </span>
              </span>
              {state(d)}
              {!isDone(d) && (
                <span className="shrink-0 font-medium tabular-nums">{formatVnd(d.left)}</span>
              )}
              {act(d)}
            </div>
          )}
        />
      )}
      {open?.what === 'new' && <TakeDeposit store={store} onClose={close} />}
      {open?.what === 'see' && <Story deposit={open.deposit} onClose={close} />}
      {open?.what === 'return' && (
        <ReturnDeposit store={store} deposit={open.deposit} onClose={close} />
      )}
      {open?.what === 'keep' && (
        <KeepDeposit store={store} deposit={open.deposit} onClose={close} />
      )}
    </>
  )
}

/** Khoản cọc đã đi những đâu, ai làm. */
function Story({ deposit: d, onClose }: { deposit: DepositView; onClose: () => void }) {
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[calc(100dvh-2rem)] grid-cols-1 overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="display pr-8 break-words text-lg leading-snug">
            {d.guestName}
          </DialogTitle>
        </DialogHeader>
        <div className="grid grid-cols-1 gap-1">
          {d.phone && <p className="tabular-nums">{d.phone}</p>}
          {d.note && (
            <p className="flex items-start gap-1.5 text-muted-foreground">
              <CalendarClock aria-hidden className="mt-0.5 size-4 shrink-0" />
              <span className="min-w-0 break-words">{d.note}</span>
            </p>
          )}
        </div>
        <ul aria-label="Sổ cọc" className="divide-y border-y">
          {d.lines.map((l) => {
            const { label, icon } = STEPS[l.kind]
            return (
              <li key={`${l.kind}${l.at}`} className="flex items-center gap-3 py-2">
                <IconTile icon={icon} />
                <span className="min-w-0 flex-1">
                  <span className="block break-words">
                    {label}
                    {l.orderLabel && ` ${l.orderLabel}`}
                    {l.note && `: ${l.note}`}
                  </span>
                  <span className="block truncate text-muted-foreground text-xs">
                    {formatDateTime(l.at)}, {l.actor}
                  </span>
                </span>
                <span className="shrink-0 font-medium tabular-nums">
                  {l.kind === 'TAKEN' || l.kind === 'RESTORED' ? '+' : '−'}
                  {formatVnd(l.amount)}
                </span>
              </li>
            )
          })}
        </ul>
        <p className="flex items-baseline justify-between gap-3">
          <span>Còn giữ</span>
          <span className="display text-2xl tabular-nums">{formatVnd(d.left)}</span>
        </p>
      </DialogContent>
    </Dialog>
  )
}
