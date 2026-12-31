import { Package, PackageOpen, Users } from 'lucide-react'
import { useState } from 'react'
import { type StockReportRow, type StoreView, useGetStockReport } from '@/api/generated/api'
import { DayStepper } from '@/components/day-stepper'
import { EmptyState } from '@/components/empty-state'
import { FoodTile } from '@/components/food-tile'
import { ItemName } from '@/components/item-name'
import { LoadError, LoadingPage } from '@/components/page-states'
import { Paged } from '@/components/pager'
import { PickOne } from '@/components/pick-one'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { ViewSwitch } from '@/components/view-switch'
import { businessDay, formatVnd, shiftDay } from '@/lib/format'
import { formatQuantity, signed } from '@/lib/quantity'
import { say } from '@/lib/wording'
import { can } from '@/session/rights'
import { useTenant } from '@/session/tenant'
import type { Span } from './loss-sheet'
import { Losses } from './losses'

const VIEWS: { key: 'items' | 'people'; label: string; icon: typeof Package }[] = [
  {
    key: 'items',
    get label() {
      return say('Nguyên liệu')
    },
    icon: Package,
  },
  { key: 'people', label: 'Theo người', icon: Users },
]

type Column = 'sold' | 'writtenOff' | 'used' | 'received' | 'counted' | 'transferred'
const COLUMNS: [Column, string, string?][] = [
  ['sold', 'Bán', 'bg-primary'],
  ['used', 'Nội bộ', 'bg-chart'],
  ['writtenOff', 'Hao hụt', 'bg-warn-ink'],
  ['received', 'Nhập'],
  ['counted', 'Lệch đếm'],
  ['transferred', 'Chuyển kho'],
]
/** Quán không chuyển hàng thì khỏi có cột toàn số 0. */
const columnsFor = (rows: StockReportRow[]) =>
  COLUMNS.filter(([key]) => key !== 'transferred' || rows.some((r) => r.transferred !== 0))

const figure = (row: StockReportRow, column: Column) =>
  column === 'counted' || column === 'transferred'
    ? signed(row[column], row.unit)
    : formatQuantity(row[column], row.unit)
/** Số cần hỏi lại: hàng mất đi mà không bán được. */
const worrying = (row: StockReportRow, column: Column) =>
  (column === 'writtenOff' && row.writtenOff > 0) || (column === 'counted' && row.counted < 0)

export function Report({ store }: { store: StoreView }) {
  const [date, setDate] = useState(() => businessDay())
  const [days, setDays] = useState(1)
  const [view, setView] = useState<'items' | 'people'>('items')
  // Thất thoát theo người là một phần của báo cáo.
  const people = can(useTenant(), 'REPORTS')
  const span = { from: shiftDay(date, 1 - days), to: date }
  return (
    <>
      <div className="bleed pad flex flex-wrap items-center gap-2 border-b py-2 md:py-3">
        <PickOne
          aria-label="Khoảng thời gian"
          className="w-38! shrink border-line-strong font-normal"
          value={String(days)}
          onChange={(next) => setDays(Number(next))}
          options={[
            { value: '1', label: 'Trong ngày' },
            { value: '7', label: '7 ngày, đến' },
            { value: '30', label: '30 ngày, đến' },
          ]}
        />
        <DayStepper date={date} onDate={setDate} />
        {people && (
          <span className="max-sm:w-full lg:ml-auto">
            <ViewSwitch named label="Cách xem" views={VIEWS} current={view} onChange={setView} />
          </span>
        )}
      </div>
      {view === 'people' ? (
        <Losses store={store} span={span} />
      ) : (
        <ByItem store={store} span={span} />
      )}
    </>
  )
}

function ByItem({ store, span }: { store: StoreView; span: Span }) {
  const report = useGetStockReport(store.id, span)
  if (report.isPending) return <LoadingPage shape="rows" />
  if (report.isError && !report.data) {
    return <LoadError error={report.error} retry={() => void report.refetch()} />
  }
  return report.data.length === 0 ? (
    <EmptyState icon={PackageOpen} title="Không có hàng ra vào trong khoảng này." />
  ) : (
    <Paged rows={report.data} label="báo cáo kho">
      {(rows) => <Rows rows={rows} />}
    </Paged>
  )
}

function Rows({ rows }: { rows: StockReportRow[] }) {
  const columns = columnsFor(rows)
  return (
    <>
      <div className="hidden lg:block">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{say('Nguyên liệu')}</TableHead>
              <TableHead className="w-52">Hàng ra</TableHead>
              {columns.map(([key, label, color]) => (
                <TableHead key={key} className="text-right">
                  <Dot color={color} />
                  {label}
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((row) => (
              <TableRow key={row.id}>
                <TableCell className="whitespace-normal break-words font-normal">
                  <span className="flex items-center gap-3">
                    <FoodTile kind="stock" size="sm" name={row.name} photoId={row.photoId} />
                    <ItemName name={row.name} />
                  </span>
                </TableCell>
                <TableCell>
                  <Outflow row={row} />
                </TableCell>
                {columns.map(([key]) => (
                  <TableCell key={key} className={`text-right tabular-nums ${tone(row, key)}`}>
                    {row[key] === 0 ? '–' : figure(row, key)}
                    {key === 'writtenOff' && <LostCost row={row} />}
                  </TableCell>
                ))}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
      <ul className="rows border-b lg:hidden">
        {rows.map((row) => (
          <li key={row.id} className="pad py-3">
            <div className="flex items-center gap-3">
              <FoodTile kind="stock" size="sm" name={row.name} photoId={row.photoId} />
              <ItemName className="font-medium" name={row.name} />
            </div>
            <div className="pt-2">
              <Outflow row={row} />
            </div>
            <dl className="grid grid-cols-3 gap-x-3 gap-y-1.5 pt-2">
              {COLUMNS.filter(([key]) => row[key] !== 0).map(([key, label, color]) => (
                <div key={key} className="min-w-0">
                  <dt className="whitespace-nowrap text-muted-foreground text-xs">
                    <Dot color={color} />
                    {label}
                  </dt>
                  <dd className={`tabular-nums ${tone(row, key)}`}>
                    {figure(row, key)}
                    {key === 'writtenOff' && <LostCost row={row} />}
                  </dd>
                </div>
              ))}
            </dl>
          </li>
        ))}
      </ul>
    </>
  )
}

/** Hao hụt cộng đếm thiếu, theo giá vốn lúc mất. */
const LostCost = ({ row }: { row: StockReportRow }) =>
  row.lostCost ? (
    <span className="block font-normal text-xs" title="Giá vốn ước tính của hàng mất đi">
      ≈ {formatVnd(row.lostCost)}
    </span>
  ) : null

const Dot = ({ color }: { color: string | undefined }) =>
  color ? (
    <span aria-hidden className={`mr-1.5 inline-block size-2.5 rounded-full ${color}`} />
  ) : null

/** Hàng ra khỏi kho đi đâu, và bao nhiêu phần trăm là hao. Mỗi dòng một đơn vị nên tính riêng. */
function Outflow({ row }: { row: StockReportRow }) {
  const out = row.sold + row.used + row.writtenOff
  if (out <= 0) return null
  const lost = Math.round((row.writtenOff / out) * 100)
  return (
    <span className="flex items-center gap-2.5">
      <span aria-hidden className="flex h-2.5 min-w-0 flex-1 gap-0.5 overflow-hidden rounded-full">
        {COLUMNS.map(
          ([key, , color]) =>
            color &&
            row[key] > 0 && (
              <span key={key} className={`min-w-1 ${color}`} style={{ flexGrow: row[key] / out }} />
            ),
        )}
      </span>
      {row.writtenOff > 0 && (
        <span className="shrink-0 font-medium text-warn-ink text-xs tabular-nums">
          hao {lost < 1 ? '<1' : lost}%
        </span>
      )}
    </span>
  )
}

function tone(row: StockReportRow, column: Column) {
  if (row[column] === 0) return 'text-muted-foreground'
  return worrying(row, column) ? 'font-medium text-warn-ink' : 'font-medium'
}
