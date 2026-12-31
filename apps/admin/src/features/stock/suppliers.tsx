import { Truck } from 'lucide-react'
import { useState } from 'react'
import type { StoreView, SupplierDebtView } from '@/api/generated/api'
import { type Column, DataTable, ROW_LINK } from '@/components/data-table'
import { EmptyState } from '@/components/empty-state'
import { Figure, Figures } from '@/components/figures'
import { IconTile } from '@/components/icon-tile'
import { ListToolbar, NothingFound } from '@/components/list-toolbar'
import { StatusPill } from '@/components/status-pill'
import { Button } from '@/components/ui/button'
import { formatVnd, searchKey } from '@/lib/format'
import { say } from '@/lib/wording'
import { DueMark, isDue } from './supplier-due'
import { SupplierEditor } from './supplier-editor'
import { debtText, SupplierSheet } from './supplier-sheet'

type Show = 'ALL' | 'OWED' | 'DUE' | 'OFF'
const FITS: Record<Show, (s: SupplierDebtView) => boolean> = {
  ALL: (s) => s.active || (s.debt ?? 0) !== 0,
  OWED: (s) => (s.debt ?? 0) > 0,
  DUE: isDue,
  OFF: (s) => !s.active,
}

const late = (s: SupplierDebtView) => s.due?.overdue ?? 0

type Props = {
  store: StoreView
  suppliers: SupplierDebtView[]
  waitingBills: number
  onAdd: () => void
  onImport: () => void
}

export function Suppliers({ store, suppliers, waitingBills, onAdd, onImport }: Props) {
  const [find, setFind] = useState('')
  const [show, setShow] = useState<Show>('ALL')
  const [openedId, setOpenedId] = useState<string | null>(null)
  const [editing, setEditing] = useState<SupplierDebtView | null>(null)
  if (suppliers.length === 0) {
    return (
      <EmptyState
        icon={Truck}
        title="Chưa có nhà cung cấp nào."
        detail={say('Thêm nơi quán hay lấy hàng để theo dõi còn nợ ai bao nhiêu.')}
        action={
          <>
            <Button onClick={onAdd}>Thêm nhà cung cấp</Button>
            <Button variant="secondary" onClick={onImport}>
              Nhập từ Excel
            </Button>
          </>
        }
      />
    )
  }
  const opened = suppliers.find((s) => s.id === openedId)
  const debts = suppliers.map((s) => s.debt ?? 0)
  const sum = (amounts: number[]) => amounts.reduce((a, b) => a + b, 0)
  const shown = suppliers
    .filter((s) => FITS[show](s) && searchKey(s.name).includes(searchKey(find)))
    .sort((a, b) => late(b) - late(a) || (b.debt ?? 0) - (a.debt ?? 0))
  const columns: Column<SupplierDebtView>[] = [
    {
      key: 'name',
      label: 'Nhà cung cấp',
      sort: (s) => s.name,
      cell: (s) => (
        <span className="flex max-w-96 items-center gap-2.5">
          <IconTile icon={Truck} quiet={!s.active} />
          <button
            type="button"
            className={ROW_LINK}
            title={s.name}
            onClick={() => setOpenedId(s.id)}
          >
            {s.name}
          </button>
        </span>
      ),
    },
    { key: 'phone', label: 'Điện thoại', cell: (s) => s.phone },
    {
      key: 'state',
      label: 'Trạng thái',
      cell: (s) => !s.active && <StatusPill tone="plain">Ngừng mua</StatusPill>,
    },
    {
      key: 'due',
      label: 'Hạn trả',
      sort: (s) => s.due?.on ?? '9999',
      cell: (s) => <DueMark due={s.due ?? null} />,
    },
    {
      key: 'debt',
      label: 'Còn nợ',
      number: true,
      sort: (s) => s.debt ?? 0,
      cell: (s) => <Debt debt={s.debt ?? 0} />,
    },
  ]
  return (
    <>
      <Figures>
        <Figure label="Đang nợ" main>
          {formatVnd(sum(debts.filter((d) => d > 0)))}
        </Figure>
        <Figure label="Quá hạn trả">{formatVnd(sum(suppliers.map(late)))}</Figure>
        <Figure label="Trả trước">
          {formatVnd(sum(debts.filter((d) => d < 0).map(Math.abs)))}
        </Figure>
        <Figure label="Chờ ghi giá">{waitingBills}</Figure>
      </Figures>
      <ListToolbar
        total={suppliers.length}
        search={{ label: 'Tìm nhà cung cấp', value: find, onChange: setFind }}
        filters={(
          [
            ['ALL', 'Tất cả'],
            ['OWED', 'Còn nợ'],
            ['DUE', 'Tới hạn trả'],
            ['OFF', 'Ngừng mua'],
          ] as const
        ).map(([key, label]) => ({ key, label, count: suppliers.filter(FITS[key]).length }))}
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
          label="Nhà cung cấp"
          columns={columns}
          groups={[{ key: 'all', title: 'Nhà cung cấp', rows: shown }]}
          phone={(s) => (
            <div className="flex items-center gap-3">
              <IconTile icon={Truck} quiet={!s.active} />
              <span className="min-w-0 flex-1">
                <button type="button" className={ROW_LINK} onClick={() => setOpenedId(s.id)}>
                  {s.name}
                </button>
                <span className="block text-muted-foreground text-xs">
                  {s.due ? <DueMark due={s.due} /> : s.phone}
                </span>
              </span>
              <span className="shrink-0 tabular-nums">
                <Debt debt={s.debt ?? 0} />
              </span>
            </div>
          )}
        />
      )}
      {opened && !editing && (
        <SupplierSheet
          store={store}
          supplier={opened}
          onEdit={() => setEditing(opened)}
          onClose={() => setOpenedId(null)}
        />
      )}
      {editing && <SupplierEditor original={editing} onClose={() => setEditing(null)} />}
    </>
  )
}

const Debt = ({ debt }: { debt: number }) =>
  debt > 0 ? (
    <span className="font-medium">{formatVnd(debt)}</span>
  ) : (
    <span className="text-muted-foreground">{debtText(debt)}</span>
  )
