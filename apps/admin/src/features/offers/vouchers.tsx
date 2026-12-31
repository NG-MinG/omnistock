import { Ticket } from 'lucide-react'
import { type ReactNode, useState } from 'react'
import type { StoreView, VoucherView } from '@/api/generated/api'
import { type Column, DataTable, ROW_LINK } from '@/components/data-table'
import { EmptyState } from '@/components/empty-state'
import { Figure, Figures } from '@/components/figures'
import { IconTile } from '@/components/icon-tile'
import { ListToolbar, NothingFound } from '@/components/list-toolbar'
import { StatusPill } from '@/components/status-pill'
import { formatDay, formatDigits, formatVnd, searchKey } from '@/lib/format'
import {
  capText,
  channelsText,
  hoursText,
  itemsText,
  minimumText,
  offText,
  placesText,
  STATES,
} from './labels'
import { VoucherSheet } from './voucher-sheet'

type Show = 'ALL' | 'RUNNING' | 'UPCOMING' | 'DONE'
const FITS: Record<Show, (v: VoucherView) => boolean> = {
  ALL: () => true,
  RUNNING: (v) => v.state === 'RUNNING',
  UPCOMING: (v) => v.state === 'UPCOMING' || v.state === 'WAITING',
  DONE: (v) => !['RUNNING', 'UPCOMING', 'WAITING'].includes(v.state),
}
const isLive = (v: VoucherView) => !FITS.DONE(v)

type Props = {
  store: StoreView
  stores: ReadonlyMap<string, string>
  vouchers: VoucherView[]
  add: ReactNode
}

export function Vouchers({ store, stores, vouchers, add }: Props) {
  const [find, setFind] = useState('')
  const [show, setShow] = useState<Show>('ALL')
  const [openedId, setOpenedId] = useState<string | null>(null)
  if (vouchers.length === 0) {
    return (
      <EmptyState
        icon={Ticket}
        title="Chưa có voucher nào."
        detail="Đặt mã, mức giảm và số lượt; thu ngân gõ mã khi khách đưa."
        action={add}
      />
    )
  }
  const shown = vouchers.filter(
    (v) => FITS[show](v) && searchKey(`${v.spec.code} ${v.spec.name}`).includes(searchKey(find)),
  )
  const live = vouchers.filter(isLive)
  const limits = ({ spec }: VoucherView) =>
    [itemsText(spec), hoursText(spec), placesText(spec, stores), channelsText(spec)]
      .filter(Boolean)
      .join(', ')
  const sum = (amounts: number[]) => amounts.reduce((a, b) => a + b, 0)
  const opened = vouchers.find((v) => v.id === openedId)
  const columns: Column<VoucherView>[] = [
    {
      key: 'code',
      label: 'Voucher',
      sort: (v) => v.spec.code,
      cell: (v) => (
        <span className="flex max-w-60 items-center gap-2.5">
          <IconTile icon={Ticket} quiet={!isLive(v)} />
          <span className="min-w-0">
            <button
              type="button"
              className={ROW_LINK}
              title={v.spec.code}
              onClick={() => setOpenedId(v.id)}
            >
              {v.spec.code}
            </button>
            <span className="block truncate text-muted-foreground text-xs" title={v.spec.name}>
              {v.spec.name}
            </span>
          </span>
        </span>
      ),
    },
    {
      key: 'off',
      label: 'Mức giảm',
      cell: (v) => (
        <Two top={offText(v.spec)} below={capText(v.spec) ?? minimumText(v.spec.minSubtotal)} />
      ),
    },
    {
      key: 'until',
      label: 'Dùng tới',
      sort: (v) => v.spec.endsOn,
      cell: (v) => <Two top={formatDay(v.spec.endsOn)} below={limits(v)} />,
    },
    { key: 'state', label: 'Trạng thái', cell: (v) => <State voucher={v} /> },
    {
      key: 'uses',
      label: 'Lượt dùng',
      sort: (v) => v.uses / v.spec.maxUses,
      cell: (v) => <Uses voucher={v} />,
    },
    {
      key: 'discounted',
      label: 'Đã giảm',
      number: true,
      sort: (v) => v.discounted,
      cell: (v) => <span className="font-medium">{formatVnd(v.discounted)}</span>,
    },
  ]
  return (
    <>
      <Figures>
        <Figure label="Đã giảm cho khách" main>
          {formatVnd(sum(vouchers.map((v) => v.discounted)))}
        </Figure>
        <Figure label="Còn giảm tối đa">
          {formatVnd(sum(live.map((v) => (v.spec.maxUses - v.uses) * v.spec.amount)))}
        </Figure>
        <Figure label="Đang chạy">{vouchers.filter(FITS.RUNNING).length}</Figure>
        <Figure label="Sắp chạy">{vouchers.filter(FITS.UPCOMING).length}</Figure>
      </Figures>
      <ListToolbar
        total={vouchers.length}
        search={{ label: 'Tìm mã, tên chương trình', value: find, onChange: setFind }}
        filters={(
          [
            ['ALL', 'Tất cả'],
            ['RUNNING', 'Đang chạy'],
            ['UPCOMING', 'Sắp chạy'],
            ['DONE', 'Đã xong'],
          ] as const
        ).map(([key, label]) => ({ key, label, count: vouchers.filter(FITS[key]).length }))}
        filter={show}
        onFilter={setShow}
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
          label="Voucher"
          columns={columns}
          groups={[{ key: 'all', title: 'Voucher', rows: shown }]}
          phone={(v) => (
            <div className="flex items-center gap-3">
              <IconTile icon={Ticket} quiet={!isLive(v)} />
              <span className="min-w-0 flex-1">
                <button type="button" className={ROW_LINK} onClick={() => setOpenedId(v.id)}>
                  {v.spec.code}
                </button>
                <span className="block truncate text-muted-foreground text-xs tabular-nums">
                  {offText(v.spec)},{' '}
                  {limits(v) || `${formatDigits(v.uses)}/${formatDigits(v.spec.maxUses)} lượt`}
                </span>
              </span>
              <State voucher={v} />
            </div>
          )}
        />
      )}
      {opened && (
        <VoucherSheet
          store={store}
          stores={stores}
          voucher={opened}
          onClose={() => setOpenedId(null)}
        />
      )}
    </>
  )
}

const Two = ({ top, below }: { top: string; below: string }) => (
  <span className="tabular-nums">
    {top}
    {below && (
      <span className="block max-w-52 truncate text-muted-foreground text-xs" title={below}>
        {below}
      </span>
    )}
  </span>
)

function State({ voucher }: { voucher: VoucherView }) {
  const { label, tone, icon } = STATES[voucher.state]
  return (
    <StatusPill tone={tone} icon={icon}>
      {label}
    </StatusPill>
  )
}

export function Uses({ voucher: v }: { voucher: VoucherView }) {
  return (
    <span className="grid w-36 gap-1 tabular-nums">
      <span>
        {formatDigits(v.uses)}
        <span className="text-muted-foreground"> / {formatDigits(v.spec.maxUses)}</span>
      </span>
      <progress aria-hidden className="bar" max={v.spec.maxUses} value={v.uses} />
    </span>
  )
}
