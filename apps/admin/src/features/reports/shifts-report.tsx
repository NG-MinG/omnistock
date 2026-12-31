import { Link } from '@tanstack/react-router'
import { Wallet } from 'lucide-react'
import { useState } from 'react'
import { type ShiftView, type StoreView, useListClosedShifts } from '@/api/generated/api'
import { type Column, DataTable, ROW_LINK } from '@/components/data-table'
import { EmptyState } from '@/components/empty-state'
import { ListToolbar, NothingFound } from '@/components/list-toolbar'
import { LoadError, LoadingPage } from '@/components/page-states'
import { Person } from '@/components/person'
import { StatusPill } from '@/components/status-pill'
import { formatDay, formatTime, formatVnd } from '@/lib/format'
import { useTenant } from '@/session/tenant'
import type { Period } from './period'

type Show = 'ALL' | 'OFF' | 'EVEN'
const off = (s: ShiftView) => s.result?.difference ?? 0
const IS: Record<Show, (s: ShiftView) => boolean> = {
  ALL: () => true,
  OFF: (s) => off(s) !== 0,
  EVEN: (s) => off(s) === 0,
}
const SHOWS: { key: Show; label: string }[] = [
  { key: 'ALL', label: 'Tất cả' },
  { key: 'OFF', label: 'Lệch' },
  { key: 'EVEN', label: 'Khớp' },
]
const EVERYONE = 'Mọi người giữ ca'

export function ShiftsReport({ store, period }: { store: StoreView; period: Period }) {
  const tenant = useTenant()
  const shifts = useListClosedShifts(store.id, period)
  const [show, setShow] = useState<Show>('ALL')
  const [person, setPerson] = useState(EVERYONE)
  if (shifts.isPending) return <LoadingPage shape="rows" />
  if (!shifts.data) return <LoadError error={shifts.error} retry={() => void shifts.refetch()} />
  const all = shifts.data
  if (all.length === 0) {
    return (
      <EmptyState
        icon={Wallet}
        title="Chưa có ca nào đóng trong khoảng này."
        detail="Ca đang mở chỉ hiện sau khi người giữ ca đếm tiền xong."
      />
    )
  }
  const byPerson = all.filter((s) => person === EVERYONE || s.cashier === person)
  const shown = byPerson.filter(IS[show])
  // Mở đúng các ca của ngày đó, nơi có cách tính và từng khoản thu chi.
  const link = (s: ShiftView) => (
    <Link
      to="/shops/$tenantId/today"
      params={{ tenantId: tenant.id }}
      search={{ store: store.id, date: s.businessDate }}
      hash="shifts"
      className={`${ROW_LINK} tabular-nums`}
    >
      {formatDay(s.businessDate)}
    </Link>
  )
  const hours = (s: ShiftView) =>
    `${formatTime(s.openedAt)} – ${s.closedAt ? formatTime(s.closedAt) : ''}`
  const columns: Column<ShiftView>[] = [
    { key: 'day', label: 'Ngày', sort: (s) => s.openedAt, cell: link },
    { key: 'hours', label: 'Giờ', extra: true, cell: hours },
    {
      key: 'cashier',
      label: 'Người giữ ca',
      sort: (s) => s.cashier,
      cell: (s) => <Person name={s.cashier} />,
    },
    {
      key: 'drawer',
      label: 'Ngăn tiền',
      extra: true,
      sort: (s) => s.drawerName,
      cell: (s) => <span className="block max-w-40 truncate">{s.drawerName}</span>,
    },
    {
      key: 'expected',
      label: 'Phải có',
      number: true,
      sort: (s) => s.result?.expected ?? 0,
      cell: (s) => formatVnd(s.result?.expected ?? 0),
    },
    {
      key: 'counted',
      label: 'Đếm được',
      number: true,
      sort: (s) => s.result?.counted ?? 0,
      cell: (s) => formatVnd(s.result?.counted ?? 0),
    },
    { key: 'off', label: 'Chênh lệch', number: true, sort: off, cell: difference },
  ]
  return (
    <>
      <ListToolbar
        total={all.length}
        filters={SHOWS.map((s) => ({ ...s, count: byPerson.filter(IS[s.key]).length }))}
        filter={show}
        onFilter={setShow}
        selects={[
          {
            label: 'Người giữ ca',
            value: person,
            onChange: setPerson,
            options: [
              { key: EVERYONE, label: EVERYONE, count: all.length },
              ...[...new Set(all.map((s) => s.cashier))].map((name) => ({
                key: name,
                label: name,
                count: all.filter((s) => s.cashier === name).length,
              })),
            ],
          },
        ]}
      />
      {shown.length === 0 ? (
        <NothingFound
          onClear={() => {
            setShow('ALL')
            setPerson(EVERYONE)
          }}
        />
      ) : (
        <DataTable
          filter={`${show}|${person}`}
          label="Ca đã đóng"
          columns={columns}
          groups={[{ key: 'all', title: 'Ca đã đóng', rows: shown }]}
          phone={(s) => (
            <div className="flex items-center gap-3">
              <span className="min-w-0 flex-1">
                {link(s)}
                <span className="block truncate text-muted-foreground text-xs">
                  {hours(s)}, {s.cashier}
                </span>
              </span>
              <span className="shrink-0">{difference(s)}</span>
            </div>
          )}
        />
      )}
    </>
  )
}

const difference = (s: ShiftView) => {
  const by = off(s)
  return by === 0 ? (
    <StatusPill tone="plain">Khớp</StatusPill>
  ) : (
    <StatusPill tone="attention">
      {by < 0 ? 'Thiếu' : 'Thừa'} {formatVnd(Math.abs(by))}
    </StatusPill>
  )
}
