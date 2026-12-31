import { BookOpen, Store } from 'lucide-react'
import { useId } from 'react'
import { useListStores } from '@/api/generated/api'
import { LoadError, LoadingPage, Message } from '@/components/page-states'
import { PickOne } from '@/components/pick-one'
import { say } from '@/lib/wording'
import { InShell } from '@/session/shell-slot'
import { editsMenu, useTenant } from '@/session/tenant'
import { SharedMenu } from './shared-menu'
import { StoreMenuView } from './store-menu'

export type MenuSearch = {
  store?: string
  /** Vé buffet chỉ khai ở thực đơn chung. */
  view?: 'options' | 'buffets'
  q?: string
  filter?: string
}

export type MenuView = {
  search: MenuSearch
  /** Nhận hàm đổi thay vì giá trị, vì bấm nhanh hai lần thì `search` ở đây có thể đã cũ. */
  onSearch: (change: (now: MenuSearch) => MenuSearch, replace?: boolean) => Promise<void>
}

/** Hai góc nhìn: thực đơn chung để sửa, và thực đơn đang bán ở từng cửa hàng. */
export function MenuPage(view: MenuView) {
  const mayEdit = editsMenu(useTenant())
  const stores = useListStores()
  const id = useId()
  if (stores.isPending) return <LoadingPage />
  if (!stores.data) return <LoadError error={stores.error} retry={() => void stores.refetch()} />

  const chosen = view.search.store ?? (mayEdit ? undefined : stores.data[0]?.id)
  const store = stores.data.find((s) => s.id === chosen)

  const scope = (
    <InShell>
      <label htmlFor={id} className="sr-only">
        Áp dụng cho
      </label>
      <PickOne
        id={id}
        className="border-line-strong font-normal"
        value={chosen ?? ''}
        onChange={(picked) =>
          void view.onSearch(({ store: _, ...rest }) =>
            picked ? { ...rest, store: picked } : rest,
          )
        }
        options={[
          ...(mayEdit ? [{ value: '', label: say('Thực đơn chung'), icon: BookOpen }] : []),
          ...stores.data.map((s) => ({ value: s.id, label: s.name, icon: Store })),
        ]}
      />
    </InShell>
  )

  return (
    <>
      {stores.data.length > 0 && scope}
      {!chosen && mayEdit ? (
        <SharedMenu {...view} />
      ) : store ? (
        <StoreMenuView key={store.id} {...view} store={store} />
      ) : (
        <Message
          title={say('Không có cửa hàng này')}
          detail={say('Đường dẫn sai, hoặc bạn không được giao cửa hàng này.')}
        />
      )}
    </>
  )
}
