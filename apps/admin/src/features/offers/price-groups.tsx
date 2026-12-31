import { Plus, Tags } from 'lucide-react'
import { type ReactNode, useState } from 'react'
import { type PriceGroupView, useGetMenu, useListPriceGroups } from '@/api/generated/api'
import { type Column, DataTable, ROW_LINK } from '@/components/data-table'
import { EmptyState } from '@/components/empty-state'
import { IconTile } from '@/components/icon-tile'
import { ListToolbar, NothingFound } from '@/components/list-toolbar'
import { PageHeader } from '@/components/page-header'
import { LoadError, LoadingPage } from '@/components/page-states'
import { StatusPill } from '@/components/status-pill'
import { Button } from '@/components/ui/button'
import { searchKey } from '@/lib/format'
import { say } from '@/lib/wording'
import { PriceGroupEditor } from './price-group-editor'

const percentText = (g: PriceGroupView) => (g.percent > 0 ? `Giảm ${g.percent}%` : 'Giá thường')
const ownText = (g: PriceGroupView) =>
  g.prices.length > 0 ? say(`${g.prices.length} món giá riêng`) : say('Không món nào giá riêng')

/** Các nhóm khách được mua giá khác: thợ, đại lý, khách quen. */
export function PriceGroups({ tabs }: { tabs: ReactNode }) {
  const groups = useListPriceGroups()
  const menu = useGetMenu()
  const [find, setFind] = useState('')
  const [editing, setEditing] = useState<{ id: string; original: PriceGroupView | null }>()
  const failed = [groups, menu].find((q) => q.isError && !q.data)
  if (failed) return <LoadError error={failed.error} retry={() => void failed.refetch()} />
  if (!groups.data || !menu.data) return <LoadingPage />
  const all = groups.data
  const shown = all.filter((g) => searchKey(g.name).includes(searchKey(find)))
  const add = (
    <Button onClick={() => setEditing({ id: crypto.randomUUID(), original: null })}>
      <Plus aria-hidden />
      Thêm nhóm giá
    </Button>
  )
  const link = (g: PriceGroupView) => (
    <button
      type="button"
      className={ROW_LINK}
      title={g.name}
      onClick={() => setEditing({ id: g.id, original: g })}
    >
      {g.name}
    </button>
  )
  const columns: Column<PriceGroupView>[] = [
    {
      key: 'name',
      label: 'Nhóm',
      sort: (g) => g.name,
      cell: (g) => (
        <span className="flex max-w-80 items-center gap-2.5">
          <IconTile icon={Tags} quiet={!g.active} />
          {link(g)}
          {!g.active && <StatusPill tone="gone">Đã tắt</StatusPill>}
        </span>
      ),
    },
    { key: 'own', label: 'Giá riêng', sort: (g) => g.prices.length, cell: ownText },
    {
      key: 'percent',
      label: 'Mức chung',
      number: true,
      sort: (g) => g.percent,
      cell: (g) => <span className="font-medium">{percentText(g)}</span>,
    },
  ]
  return (
    <>
      <PageHeader
        title="Ưu đãi"
        hint={say(
          'Xếp khách vào nhóm ở trang Khách hàng. Ở Quầy, chọn khách thì giỏ đổi theo giá của nhóm. Máy lấy giá rẻ nhất trong giá thường, giá theo lịch, giá sỉ và giá nhóm, không cộng dồn. Đơn trên sàn không áp.',
        )}
        action={all.length > 0 && add}
      />
      {tabs}
      {all.length === 0 ? (
        <EmptyState
          icon={Tags}
          title="Chưa có nhóm giá nào."
          detail="Thợ, đại lý, khách quen: mỗi nhóm một mức giá, thu ngân không phải nhớ."
          action={add}
        />
      ) : (
        <>
          <ListToolbar
            total={all.length}
            search={{ label: 'Tìm tên nhóm', value: find, onChange: setFind }}
          />
          {shown.length === 0 ? (
            <NothingFound onClear={() => setFind('')} />
          ) : (
            <DataTable
              filter={find}
              label="Giá theo nhóm"
              columns={columns}
              groups={[{ key: 'all', title: 'Giá theo nhóm', rows: shown }]}
              phone={(g) => (
                <div className="flex items-center gap-3">
                  <IconTile icon={Tags} quiet={!g.active} />
                  <span className="min-w-0 flex-1">
                    {link(g)}
                    <span className="block truncate text-muted-foreground text-xs tabular-nums">
                      {ownText(g)}
                    </span>
                  </span>
                  {g.active ? (
                    <span className="shrink-0 font-medium tabular-nums">{percentText(g)}</span>
                  ) : (
                    <StatusPill tone="gone">Đã tắt</StatusPill>
                  )}
                </div>
              )}
            />
          )}
        </>
      )}
      {editing && (
        <PriceGroupEditor
          key={editing.id}
          {...editing}
          menu={menu.data}
          onClose={() => setEditing(undefined)}
        />
      )}
    </>
  )
}
