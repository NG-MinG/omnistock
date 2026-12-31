import { CalendarDays, HandCoins } from 'lucide-react'
import { useState } from 'react'
import {
  type CommissionLine,
  type PartnerCommissions,
  useGetMyCommissions,
} from '@/api/generated/api'
import { DataTable } from '@/components/data-table'
import { EmptyState } from '@/components/empty-state'
import { Figure, Figures } from '@/components/figures'
import { type Filter, ListToolbar, NothingFound } from '@/components/list-toolbar'
import { Meta } from '@/components/meta'
import { PageHeader } from '@/components/page-header'
import { LoadError, LoadingPage } from '@/components/page-states'
import { Section } from '@/components/section'
import { StatusPill } from '@/components/status-pill'
import { formatDate, formatDay, formatVnd, searchKey } from '@/lib/format'
import {
  COMMISSION_STAGES,
  COMMISSION_STATE,
  type CommissionStage,
  isGone,
} from './commission-state'

/** Máy chủ trả tối đa bấy nhiêu khoản, mới nhất trước. */
const SHOWN = 200

export function CommissionsPage() {
  const mine = useGetMyCommissions()
  if (mine.isPending) return <LoadingPage shape="figures" />
  if (!mine.data) return <LoadError error={mine.error} retry={() => void mine.refetch()} />
  const { data } = mine
  return (
    <>
      <PageHeader
        title="Hoa hồng"
        hint="Tính trên tiền cửa hàng đóng cho Omnistock, giữ 45 ngày rồi trả. Cửa hàng được hoàn tiền thì khoản đó bị trừ lại. Số ở đây là trước thuế."
      />
      <Figures>
        <Figure
          label="Chờ Omnistock trả"
          main
          note={data.percent ? `Mức ${data.percent}%` : 'Chưa đặt mức'}
        >
          {formatVnd(data.payable)}
        </Figure>
        <Figure label="Chưa tới hạn">{formatVnd(data.waiting)}</Figure>
        <Figure label="Sẽ trừ lại">{formatVnd(data.clawBack)}</Figure>
        <Figure label="Đã nhận">{formatVnd(data.paid)}</Figure>
      </Figures>
      {data.lines.length === 0 ? (
        <EmptyState
          icon={HandCoins}
          title="Chưa có khoản nào"
          detail="Cửa hàng của bạn đóng tiền cho Omnistock thì hoa hồng hiện ở đây."
        />
      ) : (
        <Lines lines={data.lines} />
      )}
      {data.payouts.length > 0 && <Payouts payouts={data.payouts} />}
    </>
  )
}

function Lines({ lines }: { lines: CommissionLine[] }) {
  const [find, setFind] = useState('')
  const [filter, setFilter] = useState<CommissionStage>('ALL')
  const filters: Filter<CommissionStage>[] = COMMISSION_STAGES.map(({ key, label, states }) => ({
    key,
    label,
    count: lines.filter((l) => states.includes(l.state)).length,
  }))
  const states = COMMISSION_STAGES.find((s) => s.key === filter)?.states ?? []
  const shown = lines.filter(
    (l) => states.includes(l.state) && searchKey(l.shopName).includes(searchKey(find)),
  )
  const name = (l: CommissionLine) => (
    <span className="line-clamp-2 whitespace-normal break-words font-medium" title={l.shopName}>
      {l.shopName}
    </span>
  )
  const state = (l: CommissionLine) => (
    <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
      <StatusPill tone={COMMISSION_STATE[l.state].tone}>
        {COMMISSION_STATE[l.state].label}
      </StatusPill>
      {l.state === 'HELD' && (
        <span className="text-muted-foreground text-sm tabular-nums">
          tới {formatDay(l.releasesOn)}
        </span>
      )}
    </span>
  )
  const paid = (l: CommissionLine) => (
    <span className="text-muted-foreground tabular-nums">
      {l.percent}% của {formatVnd(l.paidAmount)}
    </span>
  )
  const amount = (l: CommissionLine) => (
    <span className={`font-medium tabular-nums ${isGone(l.state) ? 'line-through' : ''}`}>
      {formatVnd(l.amount)}
    </span>
  )
  return (
    <>
      <ListToolbar
        total={lines.length}
        search={{ label: 'Tìm cửa hàng', value: find, onChange: setFind }}
        filters={filters}
        filter={filter}
        onFilter={setFilter}
      />
      {shown.length === 0 ? (
        <NothingFound
          onClear={() => {
            setFind('')
            setFilter('ALL')
          }}
        />
      ) : (
        <DataTable
          label="Các khoản hoa hồng"
          filter={`${filter}|${find}`}
          groups={[{ key: 'all', title: 'Tất cả', rows: shown }]}
          columns={[
            { key: 'shop', label: 'Cửa hàng', fixed: true, cell: name, sort: (l) => l.shopName },
            { key: 'state', label: 'Trạng thái', cell: state },
            {
              key: 'earned',
              label: 'Ngày đóng tiền',
              cell: (l) => formatDay(l.earnedOn),
              sort: (l) => l.earnedOn,
            },
            { key: 'paid', label: 'Cách tính', number: true, cell: paid },
            {
              key: 'amount',
              label: 'Hoa hồng',
              number: true,
              cell: amount,
              sort: (l) => l.amount,
            },
          ]}
          phone={(l) => (
            <div className="grid gap-1">
              <div className="flex items-start justify-between gap-3">
                <span className="min-w-0">{name(l)}</span>
                <span className="shrink-0">{amount(l)}</span>
              </div>
              {state(l)}
            </div>
          )}
        />
      )}
      {lines.length === SHOWN && (
        <p className="py-3 text-muted-foreground">Đang hiện {SHOWN} khoản mới nhất.</p>
      )}
    </>
  )
}

const Payouts = ({ payouts }: Pick<PartnerCommissions, 'payouts'>) => (
  <Section title="Các lần đã nhận" count={payouts.length}>
    <ul className="rows">
      {payouts.map((p) => (
        <li key={p.id} className="pad flex items-center justify-between gap-3 py-2.5">
          <span className="grid min-w-0 gap-0.5">
            <span className="line-clamp-2 min-w-0 wrap-anywhere font-normal">{p.reference}</span>
            <span className="text-muted-foreground text-sm">
              <Meta icon={CalendarDays} label="Ngày trả">
                {formatDate(p.createdAt)}
              </Meta>
            </span>
          </span>
          <span className="shrink-0 font-medium tabular-nums">{formatVnd(p.amount)}</span>
        </li>
      ))}
    </ul>
  </Section>
)
