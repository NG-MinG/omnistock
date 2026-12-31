import { createFileRoute } from '@tanstack/react-router'
import {
  PURCHASING_VIEWS,
  PurchasingPage,
  type PurchasingView,
} from '@/features/stock/purchasing-page'
import { readStoreSearch, StoreScope, type StoreSearch } from '@/features/stores/store-scope'

export const Route = createFileRoute('/shops/$tenantId/purchasing')({
  validateSearch: (search: Record<string, unknown>): StoreSearch & { view?: PurchasingView } => {
    const view = PURCHASING_VIEWS.find((v) => v === search.view)
    return { ...readStoreSearch(search), ...(view && { view: view }) }
  },
  component: () => {
    const navigate = Route.useNavigate()
    const search = Route.useSearch()
    return (
      <StoreScope
        storeId={search.store}
        onStore={(id) => navigate({ search: (now) => ({ ...now, store: id }) })}
      >
        {(store) => (
          <PurchasingPage
            store={store}
            view={search.view ?? 'suppliers'}
            onView={(view) =>
              navigate({
                search: ({ view: _, ...rest }) =>
                  view === 'suppliers' ? rest : { ...rest, view: view },
              })
            }
          />
        )}
      </StoreScope>
    )
  },
})
