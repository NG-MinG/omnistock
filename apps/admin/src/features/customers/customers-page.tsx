import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { FileSpreadsheet, Hourglass, UserRound, Users } from 'lucide-react'
import { useState } from 'react'
import {
  type CustomerView,
  type StoreView,
  searchCustomers,
  useListOwingCustomers,
} from '@/api/generated/api'
import { type Column, DataTable, ROW_LINK } from '@/components/data-table'
import { EmptyState } from '@/components/empty-state'
import { Figure, Figures } from '@/components/figures'
import { ListToolbar, NothingFound } from '@/components/list-toolbar'
import { MoreMenu } from '@/components/more-menu'
import { PageHeader } from '@/components/page-header'
import { LoadError, LoadingPage } from '@/components/page-states'
import { PersonIcon } from '@/components/person'
import { StatusPill } from '@/components/status-pill'
import { Button } from '@/components/ui/button'
import { formatDay, formatVnd, searchKey } from '@/lib/format'
import { useSettled } from '@/lib/use-settled'
import { useTenant } from '@/session/tenant'
import { CustomerEditor } from './customer-editor'
import { CustomerSheet } from './customer-sheet'
import { CustomerImportSheet } from './import-sheet'

type Show = 'ALL' | 'OWING' | 'OVERDUE'

const sum = (customers: CustomerView[]) => customers.reduce((total, c) => total + c.debt, 0)

/** Khách của cả cửa hàng: ai còn nợ, nợ từ bao giờ, còn được nợ bao nhiêu. */
export function CustomersPage({ store }: { store: StoreView }) {
  const [find, setFind] = useState('')
  const [show, setShow] = useState<Show>('ALL')
  const [openedId, setOpenedId] = useState<string | null>(null)
  const [editing, setEditing] = useState<CustomerView | 'new' | null>(null)
  const [importing, setImporting] = useState(false)
  const { role } = useTenant()
  const query = useSettled(find.trim())
  const owing = useListOwingCustomers()
  const found = useQuery({
    queryKey: ['customers', 'search', query],
    queryFn: () => searchCustomers({ query }),
    placeholderData: keepPreviousData,
  })
  if (owing.isPending || found.isPending) return <LoadingPage />
  const failed = [owing, found].find((q) => q.isError && !q.data)
  if (failed) return <LoadError error={failed.error} retry={() => void failed.refetch()} />

  const debtors = owing.data?.customers ?? []
  const everyone = found.data?.customers ?? []
  const digits = find.replace(/\D/g, '')
  const named = debtors.filter(
    (c) =>
      searchKey(c.name).includes(searchKey(find.trim())) ||
      (digits.length >= 3 && !!c.phone?.includes(digits)),
  )
  const lists: Record<Show, CustomerView[]> = {
    ALL: everyone,
    OWING: named,
    OVERDUE: named.filter((c) => c.overdue),
  }
  const shown = lists[show]
  const late = debtors.filter((c) => c.overdue)
  const oldest = debtors
    .map((c) => c.owingSince)
    .filter((day) => !!day)
    .sort()[0]
  const opened = [...everyone, ...debtors].find((c) => c.id === openedId)
  const none = everyone.length === 0 && debtors.length === 0 && !query && !find
  const add = (
    <Button onClick={() => setEditing('new')}>
      <UserRound aria-hidden />
      Thêm khách
    </Button>
  )
  const columns: Column<CustomerView>[] = [
    {
      key: 'name',
      label: 'Khách',
      sort: (c) => c.name,
      cell: (c) => (
        <span className="flex max-w-96 items-center gap-2.5">
          <PersonIcon name={c.name} quiet={c.debt === 0} />
          <button
            type="button"
            className={ROW_LINK}
            title={c.name}
            onClick={() => setOpenedId(c.id)}
          >
            {c.name}
          </button>
        </span>
      ),
    },
    { key: 'phone', label: 'Điện thoại', cell: (c) => c.phone },
    {
      key: 'since',
      label: 'Nợ từ',
      sort: (c) => c.owingSince ?? '9999',
      cell: (c) => <Since customer={c} />,
    },
    {
      key: 'limit',
      label: 'Được nợ tối đa',
      number: true,
      extra: true,
      sort: (c) => c.creditLimit,
      cell: (c) => c.creditLimit > 0 && formatVnd(c.creditLimit),
    },
    {
      key: 'debt',
      label: 'Đang nợ',
      number: true,
      sort: (c) => c.debt,
      cell: (c) => <Debt customer={c} />,
    },
  ]
  return (
    <>
      <PageHeader
        title="Khách hàng"
        action={
          !none && (
            <span className="flex gap-2">
              {add}
              <MoreMenu
                items={[
                  {
                    label: 'Nhập từ Excel',
                    icon: FileSpreadsheet,
                    onClick: () => setImporting(true),
                  },
                ]}
              />
            </span>
          )
        }
      />
      {none ? (
        <EmptyState
          icon={Users}
          title="Chưa có khách nào."
          detail="Thêm khách quen và mức được nợ, rồi thu ngân mới ghi nợ được."
          action={
            <div className="flex flex-wrap justify-center gap-2">
              {add}
              <Button variant="secondary" onClick={() => setImporting(true)}>
                <FileSpreadsheet aria-hidden />
                Nhập từ Excel
              </Button>
            </div>
          }
        />
      ) : (
        <>
          <Figures>
            <Figure label="Khách đang nợ" main>
              {formatVnd(sum(debtors))}
            </Figure>
            <Figure label="Quá hạn">{formatVnd(sum(late))}</Figure>
            <Figure label="Người nợ">{debtors.length}</Figure>
            <Figure label="Nợ lâu nhất">{oldest ? formatDay(oldest) : 'Không có'}</Figure>
          </Figures>
          <ListToolbar
            total={everyone.length + debtors.length}
            search={{ label: 'Tìm tên, số điện thoại', value: find, onChange: setFind }}
            filters={(
              [
                ['ALL', 'Tất cả'],
                ['OWING', 'Đang nợ'],
                ['OVERDUE', 'Quá hạn'],
              ] as const
            ).map(([key, label]) => ({ key, label, count: lists[key].length }))}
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
              label="Khách hàng"
              columns={columns}
              groups={[{ key: 'all', title: 'Khách hàng', rows: shown }]}
              phone={(c) => (
                <div className="flex items-center gap-3">
                  <PersonIcon name={c.name} quiet={c.debt === 0} />
                  <span className="min-w-0 flex-1">
                    <button type="button" className={ROW_LINK} onClick={() => setOpenedId(c.id)}>
                      {c.name}
                    </button>
                    <span className="block text-muted-foreground text-xs">
                      {c.owingSince ? <Since customer={c} prefix="Nợ từ " /> : c.phone}
                    </span>
                  </span>
                  <span className="shrink-0 tabular-nums">
                    <Debt customer={c} />
                  </span>
                </div>
              )}
            />
          )}
          {show === 'ALL' && found.data?.more && (
            <p className="py-3 text-muted-foreground">
              Đang hiện {everyone.length} khách đầu. Gõ tên hoặc số để tìm người khác.
            </p>
          )}
        </>
      )}
      {opened && !editing && (
        <CustomerSheet
          store={store}
          customer={opened}
          onEdit={() => setEditing(opened)}
          onClose={() => setOpenedId(null)}
        />
      )}
      {importing && (
        <CustomerImportSheet
          store={store}
          owner={role === 'OWNER'}
          onClose={() => setImporting(false)}
        />
      )}
      {editing && (
        <CustomerEditor
          original={editing === 'new' ? null : editing}
          onClose={() => setEditing(null)}
        />
      )}
    </>
  )
}

function Since({ customer: c, prefix = '' }: { customer: CustomerView; prefix?: string }) {
  if (!c.owingSince) return null
  return (
    <span className="inline-flex flex-wrap items-center gap-2 tabular-nums">
      {prefix}
      {formatDay(c.owingSince)}
      {c.overdue && (
        <StatusPill tone="attention" icon={Hourglass}>
          Quá hạn
        </StatusPill>
      )}
    </span>
  )
}

const Debt = ({ customer: { debt } }: { customer: CustomerView }) =>
  debt > 0 ? (
    <span className="font-medium">{formatVnd(debt)}</span>
  ) : (
    <span className="text-muted-foreground">Hết nợ</span>
  )
