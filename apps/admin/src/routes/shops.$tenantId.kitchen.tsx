import { createFileRoute } from '@tanstack/react-router'
import { KitchenPage } from '@/features/selling/kitchen-page'
import { readStoreSearch, StoreScope, type StoreSearch } from '@/features/stores/store-scope'

type Search = StoreSearch & { station?: string }

export const Route = createFileRoute('/shops/$tenantId/kitchen')({
  validateSearch: ({ station, ...search }): Search => ({
    ...readStoreSearch(search),
    ...(typeof station === 'string' && station && { station }),
  }),
  component: () => {
    const navigate = Route.useNavigate()
    const search = Route.useSearch()
    return (
      <StoreScope storeId={search.store} onStore={(id) => navigate({ search: { store: id } })}>
        {(store) => (
          <KitchenPage
            store={store}
            station={search.station}
            onStation={(station) =>
              navigate({
                search: ({ station: _, ...now }) => ({ ...now, ...(station && { station }) }),
                replace: true,
              })
            }
          />
        )}
      </StoreScope>
    )
  },
})
