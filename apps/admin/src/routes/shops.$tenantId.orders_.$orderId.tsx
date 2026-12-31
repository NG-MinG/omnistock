import { createFileRoute } from '@tanstack/react-router'
import { type ListPlace, readListPlace } from '@/features/orders/list-place'
import { type Doing, OrderPage } from '@/features/orders/order-page'
import { readStoreSearch, StoreScope, type StoreSearch } from '@/features/stores/store-scope'

/** `pay`: mở sẵn hộp thu tiền. */
type Search = { pay?: 1; view?: Doing }

export const Route = createFileRoute('/shops/$tenantId/orders_/$orderId')({
  validateSearch: (search: Record<string, unknown>): StoreSearch & ListPlace & Search => ({
    ...readStoreSearch(search),
    ...readListPlace(search),
    ...(Number(search.pay) === 1 && { pay: 1 as const }),
    ...((search.view === 'add-items' || search.view === 'return') && { view: search.view }),
  }),
  component: () => {
    const { pay, view, ...scope } = Route.useSearch()
    const { orderId } = Route.useParams()
    const navigate = Route.useNavigate()
    return (
      <StoreScope storeId={scope.store}>
        {(store) => (
          <OrderPage
            key={orderId}
            store={store}
            orderId={orderId}
            paying={!!pay}
            doing={view}
            onDoing={(next) => navigate({ search: { ...scope, ...(next && { view: next }) } })}
          />
        )}
      </StoreScope>
    )
  },
})
