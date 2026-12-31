import type { ReactNode } from 'react'
import { type Filter, ListToolbar } from '@/components/list-toolbar'
import { TabsBar } from '@/components/tabs-bar'
import type { MenuView } from './menu-page'

type Props = MenuView & {
  total: number
  filters?: Filter<string>[]
  filter: string
  onFilter: (key: string) => void
  action?: ReactNode
}

export function MenuToolbar({ search, onSearch, ...list }: Props) {
  return (
    <>
      <TabsBar
        label="Phần của hàng hóa"
        current={search.view ?? 'items'}
        tabs={[
          { key: 'items', label: 'Hàng' },
          { key: 'options', label: 'Tùy chọn' },
        ]}
        onChange={(key) =>
          onSearch(({ view: _, filter: __, ...rest }) =>
            key === 'items' ? rest : { ...rest, view: key },
          )
        }
      />
      <ListToolbar
        {...list}
        search={{
          label: 'Tìm theo tên',
          value: search.q ?? '',
          // Gắn thẳng vào đường dẫn thì hỏng bộ gõ tiếng Việt.
          loose: true,
          onChange: (typed) =>
            void onSearch(({ q: _, ...rest }) => (typed ? { ...rest, q: typed } : rest), true),
        }}
      />
    </>
  )
}
