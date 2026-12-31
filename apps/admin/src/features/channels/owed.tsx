import { Hourglass, Share2 } from 'lucide-react'
import { useState } from 'react'
import { type ChannelAccount, type StoreView, useListChannelAccounts } from '@/api/generated/api'
import { ChannelMark } from '@/components/channel-mark'
import { type Column, DataTable, ROW_LINK } from '@/components/data-table'
import { EmptyState } from '@/components/empty-state'
import { Figure, Figures } from '@/components/figures'
import { LoadError, LoadingPage } from '@/components/page-states'
import { StatusPill } from '@/components/status-pill'
import { holderOf } from '@/lib/channels'
import { formatDate, formatDigits, formatVnd } from '@/lib/format'
import { sayFor } from '@/lib/wording'
import { daysSince, sumOwed } from './owed-orders'
import { SettleSheet } from './settle-sheet'

type Row = ChannelAccount & { id: string }

export function Owed({ store }: { store: StoreView }) {
  const accounts = useListChannelAccounts(store.id)
  const [settling, setSettling] = useState<ChannelAccount | null>(null)
  if (accounts.isPending) return <LoadingPage shape="figures" />
  if (!accounts.data) {
    return <LoadError error={accounts.error} retry={() => void accounts.refetch()} />
  }
  if (accounts.data.length === 0) {
    return (
      <EmptyState
        icon={Share2}
        title="Không ai còn giữ tiền của bạn."
        detail={sayFor(
          'Bán ở Quầy hoặc Mang đi, chọn sàn ở ô Bán qua, đơn sẽ chờ đối soát ở đây. Đơn gửi đơn vị giao hàng thu hộ cũng vậy.',
          'Bán ở Quầy, chọn sàn ở ô Bán qua, đơn sẽ chờ đối soát ở đây. Đơn gửi đơn vị giao hàng thu hộ cũng vậy.',
        )}
      />
    )
  }
  const rows: Row[] = accounts.data.map((a) => ({ ...a, id: a.account }))
  const oldest = rows.map((a) => a.oldest).sort()[0] ?? ''
  const columns: Column<Row>[] = [
    {
      key: 'channel',
      label: 'Bên giữ tiền',
      sort: (a) => holderOf(a).label,
      cell: (a) => <Name account={a} onOpen={() => setSettling(a)} />,
    },
    {
      key: 'orders',
      label: 'Đơn chờ',
      number: true,
      sort: (a) => a.orders,
      cell: (a) => formatDigits(a.orders),
    },
    {
      key: 'oldest',
      label: 'Lâu nhất từ',
      sort: (a) => a.oldest,
      cell: (a) => <Since at={a.oldest} late={a.late} />,
    },
    {
      key: 'owed',
      label: 'Còn nợ',
      number: true,
      sort: (a) => a.owed,
      cell: (a) => <span className="font-medium">{formatVnd(a.owed)}</span>,
    },
  ]
  return (
    <>
      <Figures>
        <Figure label="Đang giữ" main>
          {formatVnd(sumOwed(rows))}
        </Figure>
        <Figure label="Đơn chờ">{formatDigits(rows.reduce((sum, a) => sum + a.orders, 0))}</Figure>
        <Figure label="Số bên giữ">{rows.length}</Figure>
        <Figure label="Lâu nhất">{daysSince(oldest)} ngày</Figure>
      </Figures>
      <DataTable
        label="Bên đang giữ tiền"
        columns={columns}
        groups={[{ key: 'all', title: 'Bên đang giữ tiền', rows }]}
        phone={(a) => (
          <div className="flex items-center gap-3">
            <Name account={a} onOpen={() => setSettling(a)}>
              {formatDigits(a.orders)} đơn
            </Name>
            <span className="ml-auto grid shrink-0 justify-items-end gap-1 tabular-nums">
              <span className="font-medium">{formatVnd(a.owed)}</span>
              {a.late && <Late at={a.oldest} />}
            </span>
          </div>
        )}
      />
      {settling && (
        <SettleSheet store={store} holder={settling} onClose={() => setSettling(null)} />
      )}
    </>
  )
}

function Name(props: { account: ChannelAccount; onOpen: () => void; children?: React.ReactNode }) {
  const { label, icon, mark, logo } = holderOf(props.account)
  return (
    <span className="flex min-w-0 items-center gap-2.5">
      <ChannelMark icon={icon} mark={mark} logo={logo} />
      <span className="min-w-0">
        <button type="button" className={ROW_LINK} onClick={props.onOpen}>
          {label}
        </button>
        {props.children && (
          <span className="block text-muted-foreground text-xs">{props.children}</span>
        )}
      </span>
    </span>
  )
}

const Since = ({ at, late }: { at: string; late: boolean }) => (
  <span className="inline-flex items-center gap-2 tabular-nums">
    {formatDate(at)}
    {late && <Late at={at} />}
  </span>
)

export const Late = ({ at }: { at: string }) => (
  <StatusPill tone="attention" icon={Hourglass}>
    {`${daysSince(at)} ngày`}
  </StatusPill>
)
