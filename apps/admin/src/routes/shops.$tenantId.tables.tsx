import { createFileRoute } from '@tanstack/react-router'
import { FloorPage } from '@/features/selling/floor-page'
import { TablesPage } from '@/features/selling/tables-page'
import { readStoreSearch, StoreScope, type StoreSearch } from '@/features/stores/store-scope'

export const Route = createFileRoute('/shops/$tenantId/tables')({
  validateSearch: (search: Record<string, unknown>): StoreSearch & { view?: 'arrange' } => ({
    ...readStoreSearch(search),
    ...(search.view === 'arrange' && { view: 'arrange' as const }),
  }),
  component: () => {
    const { view, ...scope } = Route.useSearch()
    const navigate = Route.useNavigate()
    return (
      <StoreScope
        storeId={scope.store}
        onStore={(id) => navigate({ search: (now) => ({ ...now, store: id }) })}
      >
        {(store) =>
          view ? (
            <TablesPage store={store} onDone={() => navigate({ search: scope })} />
          ) : (
            <FloorPage
              store={store}
              onArrange={() => navigate({ search: { ...scope, view: 'arrange' } })}
            />
          )
        }
      </StoreScope>
    )
  },
})
