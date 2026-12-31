import { Download } from 'lucide-react'
import { useState } from 'react'
import type { ItemMeasure, SalesReport, StoreView } from '@/api/generated/api'
import { type Column, DataTable } from '@/components/data-table'
import { FoodTile } from '@/components/food-tile'
import { ItemName } from '@/components/item-name'
import { ListToolbar, NothingFound } from '@/components/list-toolbar'
import { Tip } from '@/components/tip'
import { Button } from '@/components/ui/button'
import { downloadCsv } from '@/lib/csv'
import { formatDigits, formatVnd, searchKey } from '@/lib/format'
import { MEASURES, measuredText, soldText } from '@/lib/measure'
import { say } from '@/lib/wording'
import type { Period } from './period'
import { ShareBar } from './share-bar'
import { useMenuItems } from './use-menu-items'

type Row = {
  id: string
  name: string
  photoId?: string | null | undefined
  category: string
  quantity: number
  amount: number
  gifts: number
  giftAmount: number
  /** Tổng số cân, mét, lít đã bán và đã tặng, với món bán theo cân. */
  measured: number
  giftMeasured: number
  measure?: ItemMeasure
}
type Show = 'SOLD' | 'GIFTS' | 'NONE'
const IS: Record<Show, (r: Row) => boolean> = {
  SOLD: (r) => r.quantity + r.gifts > 0,
  GIFTS: (r) => r.gifts > 0,
  NONE: (r) => r.quantity + r.gifts === 0,
}
const SHOWS: { key: Show; label: string }[] = [
  { key: 'SOLD', label: 'Đã bán' },
  { key: 'GIFTS', label: 'Có tặng' },
  { key: 'NONE', label: 'Chưa ai gọi' },
]
const GONE = 'Không còn bán'

type Props = { store: StoreView; period: Period; report: SalesReport }

export function ItemsReport({ store, period, report }: Props) {
  const [find, setFind] = useState('')
  const [show, setShow] = useState<Show>('SOLD')
  const [category, setCategory] = useState(say('Mọi nhóm món'))
  const menu = useMenuItems(store)
  const known = new Map(menu?.map((i) => [i.id, i]))
  const soldIds = new Set(report.items.map((i) => i.itemId))
  const rows: Row[] = [
    ...report.items.map((i) => ({
      ...i,
      id: i.itemId,
      photoId: known.get(i.itemId)?.photoId,
      category: known.get(i.itemId)?.category ?? (menu ? GONE : ''),
    })),
    ...(menu ?? [])
      .filter((i) => !soldIds.has(i.id))
      .map((i) => ({
        ...i,
        quantity: 0,
        amount: 0,
        gifts: 0,
        giftAmount: 0,
        measured: 0,
        giftMeasured: 0,
      })),
  ]
  const total = rows.reduce((sum, r) => sum + r.amount, 0)
  const most = Math.max(...rows.map((r) => r.amount))
  const inShow = rows.filter(IS[show])
  const shown = inShow.filter(
    (r) =>
      (category === say('Mọi nhóm món') || r.category === category) &&
      searchKey(r.name).includes(searchKey(find)),
  )
  const columns: Column<Row>[] = [
    {
      key: 'name',
      label: say('Món'),
      sort: (r) => r.name,
      cell: (r) => (
        <span className="flex min-w-0 max-w-80 items-center gap-3">
          <FoodTile name={r.name} photoId={r.photoId} />
          <ItemName className="whitespace-normal font-medium" name={r.name} />
        </span>
      ),
    },
    {
      key: 'category',
      label: 'Nhóm',
      extra: true,
      sort: (r) => r.category,
      cell: (r) => <span className="block max-w-40 truncate">{r.category}</span>,
    },
    {
      key: 'quantity',
      label: 'Phần',
      number: true,
      sort: (r) => r.quantity,
      cell: (r) => soldText(r.quantity, r.measured, r.measure),
    },
    {
      key: 'gifts',
      label: 'Tặng',
      number: true,
      sort: (r) => r.gifts,
      cell: (r) => r.gifts > 0 && <span title={formatVnd(r.giftAmount)}>{gifted(r)}</span>,
    },
    {
      key: 'amount',
      label: say('Tiền món'),
      number: true,
      sort: (r) => r.amount,
      cell: (r) => <span className="font-medium">{formatVnd(r.amount)}</span>,
    },
    {
      key: 'share',
      label: 'Tỉ trọng',
      cell: (r) => (
        <span className="block w-32 lg:w-44">
          <ShareBar value={r.amount} most={most} total={total} />
        </span>
      ),
    },
  ]
  return (
    <>
      <ListToolbar
        total={rows.length}
        search={{ label: say('Tìm món'), value: find, onChange: setFind }}
        filters={SHOWS.map((s) => ({ ...s, count: rows.filter(IS[s.key]).length }))}
        filter={show}
        onFilter={setShow}
        selects={[
          {
            label: say('Nhóm món'),
            value: category,
            onChange: setCategory,
            options: [
              { key: say('Mọi nhóm món'), label: say('Mọi nhóm món'), count: inShow.length },
              ...[...new Set(rows.map((r) => r.category))].filter(Boolean).map((name) => ({
                key: name,
                label: name,
                count: inShow.filter((r) => r.category === name).length,
              })),
            ],
          },
        ]}
        action={
          <Tip label={say('Tải bảng món (CSV)')}>
            <Button
              variant="outline"
              size="icon"
              aria-label={say('Tải bảng món (CSV)')}
              onClick={() => downloadCsv(`mon-ban_${period.from}_${period.to}.csv`, csvOf(rows))}
            >
              <Download aria-hidden />
            </Button>
          </Tip>
        }
      />
      {shown.length === 0 ? (
        <NothingFound
          onClear={() => {
            setFind('')
            setShow('SOLD')
            setCategory(say('Mọi nhóm món'))
          }}
        />
      ) : (
        <DataTable
          filter={`${show}|${category}|${find}`}
          label={say('Món đã bán')}
          columns={columns}
          groups={[{ key: 'all', title: say('Món đã bán'), rows: shown }]}
          phone={(r) => (
            <div className="flex items-center gap-3">
              <FoodTile name={r.name} photoId={r.photoId} />
              <span className="min-w-0 flex-1">
                <ItemName className="font-medium" name={r.name} />
                <span className="text-muted-foreground text-xs tabular-nums">
                  {r.measure
                    ? measuredText(r.measured, r.measure)
                    : say(`${formatDigits(r.quantity)} phần`)}
                  {r.gifts > 0 && `, tặng ${gifted(r)}`}
                </span>
              </span>
              <span className="grid w-28 shrink-0 gap-1">
                <span className="text-right font-medium tabular-nums">{formatVnd(r.amount)}</span>
                <ShareBar value={r.amount} most={most} total={total} />
              </span>
            </div>
          )}
        />
      )}
    </>
  )
}

const gifted = (r: Row) => soldText(r.gifts, r.giftMeasured, r.measure)

/** Luôn đủ mọi món của kỳ, không theo bộ lọc, để tổng trong tệp khớp với tổng của báo cáo. */
const csvOf = (rows: Row[]) => [
  [
    say('Món'),
    'Nhóm',
    say('Số phần'),
    say('Tiền món'),
    say('Số phần tặng'),
    say('Tiền món tặng'),
    'Đơn vị',
  ],
  ...rows.map((r) => [
    r.name,
    r.category,
    r.measure ? r.measured / 1000 : r.quantity,
    r.amount,
    r.measure ? r.giftMeasured / 1000 : r.gifts,
    r.giftAmount,
    r.measure ? MEASURES[r.measure].unit : '',
  ]),
]
