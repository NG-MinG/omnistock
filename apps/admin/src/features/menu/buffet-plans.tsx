import { Ticket } from 'lucide-react'
import type { BuffetPlanView, CategoryView } from '@/api/generated/api'
import { type Column, DataTable, ROW_LINK } from '@/components/data-table'
import { EmptyState } from '@/components/empty-state'
import { IconTile } from '@/components/icon-tile'
import { NothingFound } from '@/components/list-toolbar'
import { StatusPill } from '@/components/status-pill'
import { formatVnd } from '@/lib/format'
import { say } from '@/lib/wording'

type Props = {
  plans: BuffetPlanView[]
  searching: boolean
  categories: CategoryView[]
  onClear: () => void
  onEdit: (plan: BuffetPlanView) => void
}

const eating = (p: BuffetPlanView) => (p.minutes ? `${p.minutes} phút` : 'Không giới hạn')
const dearest = (p: BuffetPlanView) => Math.max(...p.tickets.map((t) => t.price))

export function BuffetPlans({ plans, searching, categories, onClear, onEdit }: Props) {
  if (plans.length === 0) {
    return searching ? (
      <NothingFound onClear={onClear} />
    ) : (
      <EmptyState
        icon={Ticket}
        title="Chưa có loại vé nào."
        detail={say('Khai giá vé, giờ ăn và nhóm món đi kèm; bán vé ở màn của bàn.')}
      />
    )
  }
  const nameOf = new Map(categories.map((c) => [c.id, c.name]))
  const covers = (p: BuffetPlanView) =>
    p.categoryIds.flatMap((id) => nameOf.get(id) ?? []).join(', ')
  const link = (p: BuffetPlanView) => (
    <button type="button" className={ROW_LINK} title={p.name} onClick={() => onEdit(p)}>
      {p.name}
    </button>
  )
  const state = (p: BuffetPlanView) =>
    p.active ? (
      <span className="text-muted-foreground">Đang bán</span>
    ) : (
      <StatusPill tone="plain">Ngừng bán</StatusPill>
    )
  const columns: Column<BuffetPlanView>[] = [
    {
      key: 'name',
      label: 'Loại vé',
      sort: (p) => p.name,
      cell: (p) => (
        <span className="flex max-w-96 items-center gap-3">
          <IconTile icon={Ticket} quiet={!p.active} />
          <span className="grid min-w-0">
            {link(p)}
            <span className="truncate text-muted-foreground text-xs" title={covers(p)}>
              {covers(p)}
            </span>
          </span>
        </span>
      ),
    },
    {
      key: 'minutes',
      label: 'Giờ ăn',
      sort: (p) => p.minutes ?? Number.POSITIVE_INFINITY,
      cell: (p) => <span className="tabular-nums">{eating(p)}</span>,
    },
    { key: 'state', label: 'Trạng thái', sort: (p) => (p.active ? 0 : 1), cell: state },
    {
      key: 'price',
      label: 'Giá vé',
      number: true,
      sort: dearest,
      cell: (p) => (
        <span className="grid justify-items-end">
          {p.tickets.slice(0, p.tickets.length > 2 ? 1 : 2).map((t) => (
            <span key={t.itemId} className="flex max-w-72 gap-2">
              <span className="truncate text-muted-foreground">{t.name}</span>
              <span className="shrink-0 font-medium tabular-nums">{formatVnd(t.price)}</span>
            </span>
          ))}
          {p.tickets.length > 2 && (
            <span className="text-muted-foreground text-xs">và {p.tickets.length - 1} vé khác</span>
          )}
        </span>
      ),
    },
  ]
  return (
    <DataTable
      filter={searching ? 'found' : 'all'}
      label="Loại vé buffet"
      columns={columns}
      groups={[{ key: 'all', title: 'Loại vé buffet', rows: plans }]}
      phone={(p) => (
        <div className="flex items-center gap-3">
          <IconTile icon={Ticket} quiet={!p.active} />
          <span className="min-w-0 flex-1">
            {link(p)}
            <span className="block truncate text-muted-foreground text-xs">
              {p.active ? eating(p) : 'Ngừng bán'}
            </span>
          </span>
          <span className="shrink-0 font-medium tabular-nums">{formatVnd(dearest(p))}</span>
        </div>
      )}
    />
  )
}
