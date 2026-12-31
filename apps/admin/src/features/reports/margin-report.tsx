import { Coins, Download, TrendingDown, TrendingUp } from 'lucide-react'
import { useState } from 'react'
import { type ItemMeasure, type StoreView, useGetMarginReport } from '@/api/generated/api'
import { type Column, DataTable } from '@/components/data-table'
import { EmptyState } from '@/components/empty-state'
import { Figure, Figures } from '@/components/figures'
import { FoodTile } from '@/components/food-tile'
import { ItemName } from '@/components/item-name'
import { ListToolbar, NothingFound } from '@/components/list-toolbar'
import { Notice } from '@/components/notice'
import { LoadError, LoadingPage } from '@/components/page-states'
import { StatusPill } from '@/components/status-pill'
import { Tip } from '@/components/tip'
import { Button } from '@/components/ui/button'
import { downloadCsv } from '@/lib/csv'
import { formatVnd, searchKey } from '@/lib/format'
import { MEASURES, perUnit, soldText } from '@/lib/measure'
import type { Period } from './period'
import { useMenuItems } from './use-menu-items'

/** Giá vốn mỗi phần tăng từ mức này so với kỳ trước thì nêu ra (INV-5, quy tắc 14). */
const RISING = 5

type Row = {
  id: string
  name: string
  photoId?: string | null | undefined
  portions: number
  /** Mặt hàng cân: tổng số cân đã bán; giá vốn là cho một kg, mét, lít. */
  measured: number
  measure: ItemMeasure
  amount: number
  /** Giá vốn mỗi phần: của phần đã bán, chưa bán thì theo giá hiện tại. */
  portionCost: number | null
  profit: number | null
  /** Lãi trên tiền mặt hàng, phần trăm. Chưa bán thì theo giá bán hiện tại. */
  rate: number | null
  /** Giá vốn tăng bao nhiêu phần trăm so với kỳ trước. */
  rise: number
}

type Show = 'ALL' | 'RISING' | 'UNKNOWN'
const FITS: Record<Show, (r: Row) => boolean> = {
  ALL: () => true,
  RISING: (r) => r.rise >= RISING,
  UNKNOWN: (r) => r.portionCost === null,
}

export function MarginReport({ store, period }: { store: StoreView; period: Period }) {
  const report = useGetMarginReport(store.id, period, {
    query: { placeholderData: (before) => before },
  })
  const menu = useMenuItems(store)
  const [find, setFind] = useState('')
  const [show, setShow] = useState<Show>('ALL')
  if (report.isPending) return <LoadingPage shape="rows" />
  if (!report.data) return <LoadError error={report.error} retry={() => void report.refetch()} />
  const { data } = report
  const known = new Map(menu?.map((i) => [i.id, i]))
  const rows = data.items.flatMap((i): Row[] => {
    const item = known.get(i.itemId)
    const name = i.name ?? item?.name
    if (!name) return [] // có định lượng nhưng cửa hàng này không bán
    const cost = i.portionCost ?? (i.quantity + i.gifts === 0 ? i.costNow : null) ?? null
    const sold = i.profit != null && i.amount > 0
    return [
      {
        id: i.itemId,
        name,
        photoId: item?.photoId,
        portions: i.quantity + i.gifts,
        measured: i.measured,
        measure: i.measure ?? null,
        amount: i.amount,
        portionCost: cost,
        profit: i.profit ?? null,
        rate: sold
          ? percent(i.profit ?? 0, i.amount)
          : cost !== null && item?.price
            ? percent(item.price - cost, item.price)
            : null,
        rise:
          i.portionCost != null && i.earlierCost
            ? percent(i.portionCost - i.earlierCost, i.earlierCost)
            : 0,
      },
    ]
  })
  if (rows.length === 0) {
    return (
      <EmptyState
        icon={Coins}
        title="Chưa có mặt hàng nào để tính lãi."
        detail="Khai định lượng cho hàng ở Kho, rồi ghi giá phiếu nhập."
      />
    )
  }
  const net = data.sales - data.refunded - data.unknownSales
  const rising = rows.filter(FITS.RISING).sort((a, b) => b.rise - a.rise)
  const shown = rows.filter((r) => FITS[show](r) && searchKey(r.name).includes(searchKey(find)))
  const columns: Column<Row>[] = [
    {
      key: 'name',
      label: 'Hàng',
      sort: (r) => r.name,
      cell: (r) => (
        <span className="flex min-w-0 max-w-80 items-center gap-3">
          <FoodTile name={r.name} photoId={r.photoId} quiet={r.portions === 0} />
          <ItemName className="whitespace-normal font-medium" name={r.name} />
        </span>
      ),
    },
    {
      key: 'portions',
      label: 'Phần',
      number: true,
      sort: (r) => r.portions,
      cell: (r) => soldText(r.portions, r.measured, r.measure),
    },
    {
      key: 'amount',
      label: 'Tiền hàng',
      number: true,
      extra: true,
      sort: (r) => r.amount,
      cell: (r) => formatVnd(r.amount),
    },
    {
      key: 'cost',
      label: 'Giá vốn một cái',
      number: true,
      sort: (r) => r.portionCost ?? -1,
      cell: (r) => (
        <span className="inline-flex items-center gap-2">
          <Rise by={r.rise} />
          <Cost of={r.portionCost} per={r.measure} />
        </span>
      ),
    },
    {
      key: 'profit',
      label: 'Lãi gộp',
      number: true,
      sort: (r) => r.profit ?? Number.NEGATIVE_INFINITY,
      cell: (r) => r.profit !== null && <Profit of={r.profit} />,
    },
    {
      key: 'rate',
      label: 'Giữ lại',
      sort: (r) => r.rate ?? Number.NEGATIVE_INFINITY,
      cell: (r) => (
        <span className="block w-32 lg:w-40">
          <Rate of={r.rate} />
        </span>
      ),
    },
  ]
  return (
    <div
      aria-busy={report.isPlaceholderData}
      className={`flex flex-1 flex-col transition-opacity ${report.isPlaceholderData ? 'opacity-50' : ''}`}
    >
      {rising[0] && (
        <Notice>
          Giá vốn {rising[0].name} tăng {rising[0].rise}% so với kỳ trước
          {rising.length > 1 && `, và ${rising.length - 1} mặt hàng khác cũng tăng`}.
        </Notice>
      )}
      <Figures>
        <Figure label="Lãi gộp ước tính" main note="Chưa trừ lương, mặt bằng, điện nước.">
          {formatVnd(data.profit)}
        </Figure>
        <Figure label="Giữ lại">{net > 0 ? `${percent(data.profit, net)}%` : '–'}</Figure>
        <Figure label="Giá vốn">{formatVnd(data.cost - data.returnedCost)}</Figure>
        <Figure label="Chưa tính được">{formatVnd(data.unknownSales)}</Figure>
      </Figures>
      <ListToolbar
        total={rows.length}
        search={{ label: 'Tìm hàng', value: find, onChange: setFind }}
        filters={(
          [
            ['ALL', 'Tất cả'],
            ['RISING', 'Giá vốn tăng'],
            ['UNKNOWN', 'Thiếu giá vốn'],
          ] as const
        ).map(([key, label]) => ({ key, label, count: rows.filter(FITS[key]).length }))}
        filter={show}
        onFilter={setShow}
        action={
          <Tip label="Tải bảng lãi gộp (CSV)">
            <Button
              variant="outline"
              size="icon"
              aria-label="Tải bảng lãi gộp (CSV)"
              onClick={() =>
                downloadCsv(`lai-gop_${period.from}_${period.to}.csv`, [
                  [
                    'Hàng',
                    'Số lượng',
                    'Tiền hàng',
                    'Giá vốn một cái (ước tính)',
                    'Lãi gộp (ước tính)',
                    'Đơn vị',
                  ],
                  ...rows.map((r) => [
                    r.name,
                    r.measure ? r.measured / 1000 : r.portions,
                    r.amount,
                    r.portionCost ?? '',
                    r.profit ?? '',
                    r.measure ? MEASURES[r.measure].unit : '',
                  ]),
                ])
              }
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
            setShow('ALL')
          }}
        />
      ) : (
        <DataTable
          filter={`${show}|${find}`}
          label="Lãi gộp theo hàng"
          columns={columns}
          groups={[{ key: 'all', title: 'Lãi gộp theo hàng', rows: shown }]}
          phone={(r) => (
            <div className="flex items-center gap-3">
              <FoodTile name={r.name} photoId={r.photoId} quiet={r.portions === 0} />
              <span className="min-w-0 flex-1">
                <ItemName className="font-medium" name={r.name} />
                <span className="flex flex-wrap items-center gap-1.5 text-muted-foreground text-xs tabular-nums">
                  {r.portionCost !== null && 'vốn '}
                  <Cost of={r.portionCost} per={r.measure} />
                  <Rise by={r.rise} />
                </span>
              </span>
              <span className="grid w-28 shrink-0 gap-1">
                <span className="text-right tabular-nums">
                  {r.profit !== null && <Profit of={r.profit} />}
                </span>
                <Rate of={r.rate} />
              </span>
            </div>
          )}
        />
      )}
    </div>
  )
}

const percent = (part: number, whole: number) => Math.round((part / whole) * 100)

const Cost = ({ of, per }: { of: number | null; per: ItemMeasure }) =>
  of === null ? <StatusPill tone="plain">Chưa biết</StatusPill> : `${formatVnd(of)}${perUnit(per)}`

const Profit = ({ of }: { of: number }) => (
  <span className={`font-medium ${of < 0 ? 'text-destructive' : ''}`}>{formatVnd(of)}</span>
)

const Rise = ({ by }: { by: number }) =>
  Math.abs(by) >= RISING && (
    <StatusPill tone={by > 0 ? 'attention' : 'busy'} icon={by > 0 ? TrendingUp : TrendingDown}>
      {Math.abs(by)}%<span className="sr-only">{by > 0 ? ' tăng' : ' giảm'}</span>
    </StatusPill>
  )

/** Trong 100 đồng khách trả thì giữ lại bao nhiêu sau tiền vật tư. */
function Rate({ of }: { of: number | null }) {
  if (of === null) return null
  return (
    <span className="flex items-center gap-2.5">
      <span aria-hidden className="h-2 min-w-0 flex-1 overflow-hidden rounded-full bg-secondary">
        <span
          className="block h-full rounded-full bg-chart"
          style={{ width: `${Math.min(100, Math.max(0, of))}%` }}
        />
      </span>
      <span className="w-9 shrink-0 text-right text-muted-foreground text-xs tabular-nums">
        {of}%
      </span>
    </span>
  )
}
