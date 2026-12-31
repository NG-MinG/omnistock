import { useState } from 'react'
import type { PriceGroupRow, SalesReport, StaffRow, StoreView } from '@/api/generated/api'
import { type Column, DataTable } from '@/components/data-table'
import { ListToolbar, NothingFound } from '@/components/list-toolbar'
import { PersonIcon } from '@/components/person'
import { Section } from '@/components/section'
import { formatDigits, formatVnd, searchKey } from '@/lib/format'
import { sayFor } from '@/lib/wording'
import type { Period } from './period'
import { ServiceWork } from './service-work'
import { ShareBar } from './share-bar'

type Row = StaffRow & { id: string }
const each = (r: Row) => Math.round(r.sales / r.orders)

type Props = { store: StoreView; period: Period; report: SalesReport }

export function StaffReport({ store, period, report }: Props) {
  const [find, setFind] = useState('')
  const rows = report.staff.map((s) => ({ ...s, id: s.userId }))
  const shown = rows.filter((r) => searchKey(r.name).includes(searchKey(find)))
  const most = Math.max(...rows.map((r) => r.sales))
  const share = (r: Row) => <ShareBar value={r.sales} most={most} total={report.totals.sales} />
  const columns: Column<Row>[] = [
    {
      key: 'name',
      label: 'Người mở đơn',
      sort: (r) => r.name,
      cell: (r) => (
        <span className="flex max-w-80 items-center gap-3" title={r.name}>
          <PersonIcon name={r.name} />
          <span className="truncate font-medium">{r.name}</span>
        </span>
      ),
    },
    {
      key: 'orders',
      label: 'Đơn',
      number: true,
      sort: (r) => r.orders,
      cell: (r) => formatDigits(r.orders),
    },
    { key: 'each', label: 'Mỗi đơn', number: true, sort: each, cell: (r) => formatVnd(each(r)) },
    {
      key: 'sales',
      label: 'Bán được',
      number: true,
      sort: (r) => r.sales,
      cell: (r) => <span className="font-medium">{formatVnd(r.sales)}</span>,
    },
    {
      key: 'share',
      label: 'Tỉ trọng',
      cell: (r) => <span className="block w-32 lg:w-44">{share(r)}</span>,
    },
  ]
  return (
    <>
      <ListToolbar
        total={rows.length}
        search={{ label: 'Tìm người', value: find, onChange: setFind }}
      />
      {shown.length === 0 ? (
        <NothingFound onClear={() => setFind('')} />
      ) : (
        <DataTable
          filter={find}
          label="Bán theo nhân viên"
          columns={columns}
          groups={[{ key: 'all', title: 'Bán theo nhân viên', rows: shown }]}
          phone={(r) => (
            <div className="flex items-center gap-3">
              <PersonIcon name={r.name} />
              <span className="min-w-0 flex-1">
                <span className="block truncate font-medium">{r.name}</span>
                <span className="text-muted-foreground text-xs tabular-nums">
                  {formatDigits(r.orders)} đơn
                </span>
              </span>
              <span className="grid w-28 shrink-0 gap-1">
                <span className="text-right font-medium tabular-nums">{formatVnd(r.sales)}</span>
                {share(r)}
              </span>
            </div>
          )}
        />
      )}
      <ServiceWork store={store} period={period} rows={report.workers} />
      <GroupSavings rows={report.priceGroups} />
      <p className="py-3 text-muted-foreground">
        {sayFor(
          'Tính cho người mở đơn, kể cả khi người khác phục vụ hay thu tiền.',
          'Tính cho người mở đơn, kể cả khi người khác thu tiền.',
        )}
      </p>
    </>
  )
}

/** Ai bán theo giá nhóm nhiều bất thường thì hiện ở đây: khách lẻ có thể bị ghi thành khách sỉ. */
function GroupSavings({ rows }: { rows: PriceGroupRow[] }) {
  if (rows.length === 0) return null
  return (
    <Section title="Bớt theo giá nhóm">
      <ul className="divide-y">
        {rows.map((r) => (
          <li key={`${r.group}|${r.userId}`} className="flex items-center gap-3 py-2.5">
            <PersonIcon name={r.name} />
            <span className="min-w-0 flex-1">
              <span className="block truncate font-medium" title={r.name}>
                {r.name}
              </span>
              <span className="block truncate text-muted-foreground text-xs tabular-nums">
                Giá {r.group}, {formatDigits(r.orders)} đơn
              </span>
            </span>
            <span className="shrink-0 font-medium tabular-nums">{formatVnd(r.saved)}</span>
          </li>
        ))}
      </ul>
    </Section>
  )
}
