import type { ReactNode } from 'react'
import { type Filter, ListToolbar } from '@/components/list-toolbar'
import { TabsBar } from '@/components/tabs-bar'
import { say, servesFood } from '@/lib/wording'
import { useSellsBuffet } from '@/session/buffet-shown'
import { useTenant } from '@/session/tenant'
import type { MenuView } from './menu-page'

type Props = MenuView & {
  total: number
  filters?: Filter<string>[]
  filter: string
  onFilter: (key: string) => void
  action?: ReactNode
  /** Thực đơn chung, nơi khai vé buffet. */
  shared?: boolean
}

export function MenuToolbar({ search, onSearch, shared: atShared, ...list }: Props) {
  const { trade } = useTenant()
  const buffet = useSellsBuffet()
  const shared = !!atShared
  const view = search.view === 'buffets' && !shared ? undefined : search.view
  return (
    <>
      <TabsBar
        label={say('Phần của thực đơn')}
        current={view ?? 'items'}
        tabs={[
          { key: 'items', label: say('Món') },
          // Tùy chọn (cỡ ly, topping) chỉ gắn được vào món nấu; hàng nhiều cỡ, màu có cách riêng.
          ...(servesFood(trade) || view ? [{ key: 'options' as const, label: 'Tùy chọn' }] : []),
          ...(shared && (buffet || view === 'buffets')
            ? [{ key: 'buffets' as const, label: 'Vé buffet' }]
            : []),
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
