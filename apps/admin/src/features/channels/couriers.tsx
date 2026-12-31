import { Plus, Truck } from 'lucide-react'
import { useState } from 'react'
import {
  type CourierView,
  type StoreView,
  useListChannelAccounts,
  useListCouriers,
} from '@/api/generated/api'
import { type Column, DataTable, ROW_LINK } from '@/components/data-table'
import { EmptyState } from '@/components/empty-state'
import { IconTile } from '@/components/icon-tile'
import { ListToolbar, NothingFound } from '@/components/list-toolbar'
import { LoadError, LoadingPage } from '@/components/page-states'
import { StatusPill } from '@/components/status-pill'
import { Button } from '@/components/ui/button'
import { formatVnd, searchKey } from '@/lib/format'
import { can } from '@/session/rights'
import { useTenant } from '@/session/tenant'
import { CourierEditor } from './courier-editor'

type Show = 'ON' | 'OFF'

type Props = { store: StoreView; adding: boolean; onAdding: (adding: boolean) => void }

/** Đơn vị giao hàng ngoài: ai đang mang hàng cho cửa hàng, còn giữ bao nhiêu tiền. */
export function Couriers({ store, adding, onAdding }: Props) {
  const paid = can(useTenant(), 'PAYOUT')
  const couriers = useListCouriers()
  const accounts = useListChannelAccounts(store.id, { query: { enabled: paid } })
  const [find, setFind] = useState('')
  const [show, setShow] = useState<Show>('ON')
  const [editing, setEditing] = useState<CourierView | null>(null)
  if (couriers.isPending) return <LoadingPage shape="list" />
  if (!couriers.data) {
    return <LoadError error={couriers.error} retry={() => void couriers.refetch()} />
  }
  const editor = (editing || adding) && (
    <CourierEditor
      original={editing}
      onClose={() => {
        setEditing(null)
        onAdding(false)
      }}
    />
  )
  if (couriers.data.length === 0) {
    return (
      <>
        <EmptyState
          icon={Truck}
          title="Chưa có đơn vị giao hàng nào."
          detail="Thêm nơi bạn hay gửi hàng để biết họ còn giữ bao nhiêu tiền thu hộ."
          action={
            <Button onClick={() => onAdding(true)}>
              <Plus aria-hidden />
              Thêm đơn vị
            </Button>
          }
        />
        {editor}
      </>
    )
  }
  const owedBy = new Map(accounts.data?.map((a) => [a.account, a.owed]))
  const inShow = (which: Show) => (c: CourierView) => c.active === (which === 'ON')
  const shown = couriers.data.filter(
    (c) =>
      inShow(show)(c) &&
      [c.name, c.phone ?? ''].some((t) => searchKey(t).includes(searchKey(find.trim()))),
  )
  const name = (c: CourierView) => (
    <button type="button" className={ROW_LINK} title={c.name} onClick={() => setEditing(c)}>
      {c.name}
    </button>
  )
  const owed = (c: CourierView) => {
    const amount = owedBy.get(c.id) ?? 0
    return (
      <span className={amount === 0 ? 'text-muted-foreground' : 'font-medium'}>
        {formatVnd(amount)}
      </span>
    )
  }
  const columns: Column<CourierView>[] = [
    {
      key: 'name',
      label: 'Đơn vị giao hàng',
      sort: (c) => c.name,
      cell: (c) => (
        <span className="flex max-w-96 items-center gap-2.5">
          <IconTile icon={Truck} quiet={!c.active} />
          {name(c)}
          {!c.active && <StatusPill tone="plain">Ngừng gửi</StatusPill>}
        </span>
      ),
    },
    {
      key: 'phone',
      label: 'Điện thoại',
      cell: (c) => <span className="tabular-nums">{c.phone}</span>,
    },
    ...(paid
      ? [
          {
            key: 'owed',
            label: 'Đang giữ',
            number: true,
            sort: (c: CourierView) => owedBy.get(c.id) ?? 0,
            cell: owed,
          },
        ]
      : []),
  ]
  return (
    <>
      <ListToolbar
        total={couriers.data.length}
        search={{ label: 'Tìm đơn vị giao hàng', value: find, onChange: setFind }}
        filters={(
          [
            ['ON', 'Đang gửi'],
            ['OFF', 'Ngừng gửi'],
          ] as const
        ).map(([key, label]) => ({
          key,
          label,
          count: couriers.data.filter(inShow(key)).length,
        }))}
        filter={show}
        onFilter={setShow}
      />
      {shown.length === 0 ? (
        <NothingFound
          onClear={() => {
            setFind('')
            setShow('ON')
          }}
        />
      ) : (
        <DataTable
          label="Đơn vị giao hàng"
          filter={`${show}|${find}`}
          columns={columns}
          groups={[{ key: 'all', title: 'Đơn vị giao hàng', rows: shown }]}
          phone={(c) => (
            <div className="flex items-center gap-3">
              <IconTile icon={Truck} quiet={!c.active} />
              <span className="min-w-0 flex-1">
                {name(c)}
                <span className="block text-muted-foreground text-xs tabular-nums">{c.phone}</span>
              </span>
              {paid && <span className="shrink-0 tabular-nums">{owed(c)}</span>}
            </div>
          )}
        />
      )}
      {editor}
    </>
  )
}
