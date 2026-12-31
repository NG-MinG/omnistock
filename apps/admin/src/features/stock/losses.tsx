import { PackageCheck } from 'lucide-react'
import { useState } from 'react'
import { type PersonLoss, type StoreView, useGetStockLosses } from '@/api/generated/api'
import { type Column, DataTable, ROW_LINK } from '@/components/data-table'
import { EmptyState } from '@/components/empty-state'
import { Figure, Figures } from '@/components/figures'
import { LoadError, LoadingPage } from '@/components/page-states'
import { PersonIcon } from '@/components/person'
import { formatDigits } from '@/lib/format'
import { say } from '@/lib/wording'
import { Flag, LossSheet, lossText, type Span } from './loss-sheet'

type Row = PersonLoss & { id: string }

/** Ai khai hàng hỏng bao nhiêu, để thấy người nhiều hơn hẳn mức chung. */
export function Losses({ store, span }: { store: StoreView; span: Span }) {
  const losses = useGetStockLosses(store.id, span)
  const [opened, setOpened] = useState<PersonLoss | null>(null)
  if (losses.isPending) return <LoadingPage shape="rows" />
  if (losses.isError && !losses.data) {
    return <LoadError error={losses.error} retry={() => void losses.refetch()} />
  }
  const { people, declared, shortage, returned } = losses.data
  const rows: Row[] = people.map((p) => ({ ...p, id: p.userId }))
  const most = Math.max(1, ...rows.map((r) => r.cost.amount ?? 0))
  const open = (r: Row) => (
    <button type="button" className={ROW_LINK} onClick={() => setOpened(r)}>
      {r.name}
    </button>
  )
  const columns: Column<Row>[] = [
    {
      key: 'name',
      label: 'Người lập phiếu',
      sort: (r) => r.name,
      cell: (r) => (
        <span className="flex max-w-64 items-center gap-3 lg:max-w-80" title={r.name}>
          <PersonIcon name={r.name} />
          <span className="min-w-0 py-1.5">
            {open(r)}
            <Flag person={r} />
          </span>
        </span>
      ),
    },
    {
      key: 'cost',
      label: 'Giá vốn',
      number: true,
      sort: (r) => r.cost.amount ?? 0,
      cell: (r) => <span className="font-medium">{lossText(r.cost)}</span>,
    },
    {
      key: 'slips',
      label: 'Phiếu',
      number: true,
      sort: (r) => r.slips,
      cell: (r) => formatDigits(r.slips),
    },
    {
      key: 'photo',
      label: 'Thiếu ảnh',
      number: true,
      extra: true,
      sort: (r) => r.withoutPhoto,
      cell: (r) => (
        <span className={r.withoutPhoto === 0 ? 'text-muted-foreground' : ''}>
          {formatDigits(r.withoutPhoto)}
        </span>
      ),
    },
    {
      key: 'before',
      label: 'Kỳ trước',
      number: true,
      extra: true,
      sort: (r) => r.before.amount ?? 0,
      cell: (r) => <span className="text-muted-foreground">{lossText(r.before)}</span>,
    },
    {
      key: 'share',
      label: 'So với nhau',
      extra: true,
      cell: (r) => (
        <span className="block w-32 lg:w-40">
          <Bar person={r} most={most} />
        </span>
      ),
    },
  ]
  return (
    <>
      <Figures>
        <Figure label="Khai hỏng, mất" main>
          {lossText(declared)}
        </Figure>
        <Figure label="Đếm thiếu">{lossText(shortage)}</Figure>
        <Figure label={say('Món hủy, trả')}>{lossText(returned)}</Figure>
        <Figure label="Thiếu ảnh">
          {formatDigits(rows.reduce((sum, r) => sum + r.withoutPhoto, 0))} phiếu
        </Figure>
      </Figures>
      {rows.length === 0 ? (
        <EmptyState icon={PackageCheck} title="Không ai khai hàng hỏng trong khoảng này." />
      ) : (
        <>
          <DataTable
            label="Hao hụt theo người"
            columns={columns}
            groups={[{ key: 'all', title: 'Hao hụt theo người', rows }]}
            phone={(r) => (
              <div className="flex items-center gap-3">
                <PersonIcon name={r.name} />
                <span className="grid min-w-0 flex-1 grid-cols-1 gap-1">
                  <span className="flex items-baseline gap-2">
                    <span className="min-w-0 flex-1">{open(r)}</span>
                    <span className="shrink-0 font-medium tabular-nums">{lossText(r.cost)}</span>
                  </span>
                  <Bar person={r} most={most} />
                  <span className="flex flex-wrap items-center gap-x-2 gap-y-1 text-muted-foreground text-xs tabular-nums">
                    {formatDigits(r.slips)} phiếu
                    {r.withoutPhoto > 0 && <span>{formatDigits(r.withoutPhoto)} thiếu ảnh</span>}
                    <Flag person={r} />
                  </span>
                </span>
              </div>
            )}
          />
          <p className="py-3 text-muted-foreground">
            Tính theo người lập phiếu, chưa chắc là người làm hỏng.
          </p>
        </>
      )}
      {opened && (
        <LossSheet store={store} span={span} person={opened} onClose={() => setOpened(null)} />
      )}
    </>
  )
}

const Bar = ({ person, most }: { person: PersonLoss; most: number }) =>
  person.cost.amount ? (
    <span aria-hidden className="block h-2 overflow-hidden rounded-full bg-secondary">
      <span
        className={`block h-full min-w-1 rounded-full ${person.standout ? 'bg-warn-ink' : 'bg-chart'}`}
        style={{ width: `${(person.cost.amount / most) * 100}%` }}
      />
    </span>
  ) : null
