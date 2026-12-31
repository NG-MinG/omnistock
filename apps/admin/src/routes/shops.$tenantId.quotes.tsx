import { createFileRoute } from '@tanstack/react-router'
import { QuotesPage } from '@/features/quotes/quotes-page'
import { readStoreSearch, StoreScope } from '@/features/stores/store-scope'

export const Route = createFileRoute('/shops/$tenantId/quotes')({
  validateSearch: readStoreSearch,
  component: () => {
    const { store: storeId } = Route.useSearch()
    const navigate = Route.useNavigate()
    return (
      <StoreScope storeId={storeId} onStore={(id) => navigate({ search: { store: id } })}>
        {(store) => <QuotesPage key={store.id} store={store} />}
      </StoreScope>
    )
  },
})
