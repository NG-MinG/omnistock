import { Store } from 'lucide-react'
import { type ReactNode, useId } from 'react'
import { type StoreView, useListStores } from '@/api/generated/api'
import { LoadError, LoadingPage, Message } from '@/components/page-states'
import { PickOne } from '@/components/pick-one'
import { say } from '@/lib/wording'
import { InShell } from '@/session/shell-slot'

export type StoreSearch = { store?: string }

export function readStoreSearch(search: Record<string, unknown>): StoreSearch {
  const id = search.store
  return typeof id === 'string' && id ? { store: id } : {}
}

type Props = {
  storeId: string | undefined
  /** Không có: trang của một bàn, một đơn, không đổi cửa hàng được. */
  onStore?: (id: string) => void
  children: (store: StoreView) => ReactNode
}

/** Màn hình làm việc tại một cửa hàng. Quán có một cửa hàng thì không hiện ô chọn. */
export function StoreScope({ storeId, onStore, children }: Props) {
  const stores = useListStores()
  const id = useId()
  if (stores.isPending) return <LoadingPage />
  if (!stores.data) return <LoadError error={stores.error} retry={() => void stores.refetch()} />
  const store = storeId ? stores.data.find((s) => s.id === storeId) : stores.data[0]
  const picker = onStore && stores.data.length > 1 && (
    <InShell>
      <label htmlFor={id} className="sr-only">
        {say('Cửa hàng')}
      </label>
      <PickOne
        id={id}
        className="border-line-strong font-normal"
        value={store?.id ?? ''}
        onChange={onStore}
        placeholder={say('Chọn cửa hàng')}
        options={stores.data.map((s) => ({ value: s.id, label: s.name, icon: Store }))}
      />
    </InShell>
  )
  if (!store) {
    return (
      <>
        {picker}
        <Message
          title={say('Không có cửa hàng này')}
          detail={say('Đường dẫn sai, hoặc bạn không được giao cửa hàng này.')}
        />
      </>
    )
  }
  return (
    <div key={store.id} className="flex flex-1 flex-col">
      {picker}
      {children(store)}
    </div>
  )
}
