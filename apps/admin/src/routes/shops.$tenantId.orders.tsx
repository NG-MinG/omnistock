import { createFileRoute } from '@tanstack/react-router'
import { type ListPlace, readListPlace } from '@/features/orders/list-place'
import { OrdersPage } from '@/features/orders/orders-page'
import { readStoreSearch, StoreScope, type StoreSearch } from '@/features/stores/store-scope'
import { businessDay } from '@/lib/format'

export const Route = createFileRoute('/shops/$tenantId/orders')({
  validateSearch: (search: Record<string, unknown>): StoreSearch & ListPlace => ({
    ...readStoreSearch(search),
    ...readListPlace(search),
  }),
  component: () => {
    const { date, q, ...scope } = Route.useSearch()
    const navigate = Route.useNavigate()
    return (
      <StoreScope
        storeId={scope.store}
        onStore={(id) => navigate({ search: (now) => ({ ...now, store: id }) })}
      >
        {(store) => (
          <OrdersPage
            store={store}
            date={date}
            wanted={q}
            // Chữ đang gõ không chất thành từng bước Quay lại.
            onWanted={(wanted) =>
              navigate({
                search: ({ date: _, ...rest }) => ({ ...rest, q: wanted }),
                replace: q !== undefined,
              })
            }
            today={businessDay()}
            onDate={(date) =>
              navigate({
                search: ({ date: _, q: __, ...rest }) => (date ? { ...rest, date: date } : rest),
              })
            }
          />
        )}
      </StoreScope>
    )
  },
})
