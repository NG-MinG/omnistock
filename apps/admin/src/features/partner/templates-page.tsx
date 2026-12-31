import { LayoutTemplate, Plus } from 'lucide-react'
import { useState } from 'react'
import { type TemplateView, useListShopTemplates } from '@/api/generated/api'
import { type Column, DataTable, ROW_LINK } from '@/components/data-table'
import { EmptyState } from '@/components/empty-state'
import { IconTile } from '@/components/icon-tile'
import { ListToolbar, NothingFound } from '@/components/list-toolbar'
import { PageHeader } from '@/components/page-header'
import { LoadError, LoadingPage } from '@/components/page-states'
import { StatusPill } from '@/components/status-pill'
import { Button } from '@/components/ui/button'
import { lineName, tradeOf } from '@/features/people/trade-choice'
import { searchKey } from '@/lib/format'
import { countOf } from './template'
import { TemplateEditor } from './template-editor'

const lineOf = (t: TemplateView) => lineName({ line: t.line, trade: tradeOf(t.line) })

/** Mẫu quán của đại lý: soạn một lần, dùng cho mọi quán cùng ngành. */
export function TemplatesPage() {
  const templates = useListShopTemplates()
  const [find, setFind] = useState('')
  const [editing, setEditing] = useState<{ id: string; original: TemplateView | null }>()
  if (templates.isPending) return <LoadingPage />
  if (!templates.data) {
    return <LoadError error={templates.error} retry={() => void templates.refetch()} />
  }
  const all = templates.data
  const shown = all.filter((t) => searchKey(t.name).includes(searchKey(find)))
  const add = (
    <Button onClick={() => setEditing({ id: crypto.randomUUID(), original: null })}>
      <Plus aria-hidden />
      Thêm mẫu
    </Button>
  )
  const link = (t: TemplateView) => (
    <button
      type="button"
      className={ROW_LINK}
      title={t.name}
      onClick={() => setEditing({ id: t.id, original: t })}
    >
      {t.name}
    </button>
  )
  const columns: Column<TemplateView>[] = [
    {
      key: 'name',
      label: 'Mẫu',
      sort: (t) => t.name,
      cell: (t) => (
        <span className="flex max-w-80 items-center gap-2.5">
          <IconTile icon={LayoutTemplate} quiet={!t.active} />
          {link(t)}
          {!t.active && <StatusPill tone="gone">Đã tắt</StatusPill>}
        </span>
      ),
    },
    { key: 'line', label: 'Ngành hàng', sort: lineOf, cell: lineOf },
    {
      key: 'dishes',
      label: 'Món',
      number: true,
      sort: (t) => countOf(t.content).dishes,
      cell: (t) => countOf(t.content).dishes,
    },
    {
      key: 'tables',
      label: 'Bàn',
      number: true,
      sort: (t) => countOf(t.content).tables,
      cell: (t) => countOf(t.content).tables || '–',
    },
  ]
  return (
    <>
      <PageHeader
        title="Mẫu quán"
        hint="Chọn mẫu lúc mở cửa hàng thì cửa hàng có sẵn món, bàn và nhịp làm việc. Sửa mẫu không đổi cửa hàng đã mở."
        action={all.length > 0 && add}
      />
      {all.length === 0 ? (
        <EmptyState
          icon={LayoutTemplate}
          title="Chưa có mẫu quán nào."
          detail="Soạn sẵn món, giá và bàn một lần, dùng cho mọi quán cùng ngành."
          action={add}
        />
      ) : (
        <>
          <ListToolbar
            total={all.length}
            search={{ label: 'Tìm mẫu quán', value: find, onChange: setFind }}
          />
          {shown.length === 0 ? (
            <NothingFound onClear={() => setFind('')} />
          ) : (
            <DataTable
              filter={find}
              label="Mẫu quán"
              columns={columns}
              groups={[{ key: 'all', title: 'Mẫu quán', rows: shown }]}
              phone={(t) => (
                <div className="flex items-center gap-3">
                  <IconTile icon={LayoutTemplate} quiet={!t.active} />
                  <span className="min-w-0 flex-1">
                    {link(t)}
                    <span className="block truncate text-muted-foreground text-xs">
                      {lineOf(t)}
                    </span>
                  </span>
                  {t.active ? (
                    <span className="shrink-0 font-medium tabular-nums">
                      {countOf(t.content).dishes} món
                    </span>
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
        <TemplateEditor key={editing.id} {...editing} onClose={() => setEditing(undefined)} />
      )}
    </>
  )
}
