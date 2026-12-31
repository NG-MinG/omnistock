import { createFileRoute } from '@tanstack/react-router'
import { StockPage, type StockView } from '@/features/stock/stock-page'
import { readStoreSearch, StoreScope, type StoreSearch } from '@/features/stores/store-scope'

const VIEWS: StockView[] = ['movements', 'documents', 'transfers', 'expiry', 'recipes']

export const Route = createFileRoute('/shops/$tenantId/stock')({
  validateSearch: (search: Record<string, unknown>): StoreSearch & { view?: StockView } => {
    const view = VIEWS.find((v) => v === search.view)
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
          <StockPage
            store={store}
            view={search.view ?? 'on-hand'}
            onView={(view) =>
              navigate({
                search: ({ view: _, ...rest }) =>
                  view === 'on-hand' ? rest : { ...rest, view: view },
              })
            }
          />
        )}
      </StoreScope>
    )
  },
})
