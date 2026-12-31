import { createFileRoute } from '@tanstack/react-router'
import { CounterPage } from '@/features/counter/counter-page'
import { readStoreSearch, StoreScope, type StoreSearch } from '@/features/stores/store-scope'

export const Route = createFileRoute('/shops/$tenantId/counter')({
  /** `add`: hàng điền sẵn vào giỏ. `quote`: giao theo báo giá. */
  validateSearch: (
    search: Record<string, unknown>,
  ): StoreSearch & { add?: string; quote?: string } => ({
    ...readStoreSearch(search),
    ...(typeof search.add === 'string' && search.add && { add: search.add }),
    ...(typeof search.quote === 'string' && search.quote && { quote: search.quote }),
  }),
  component: () => {
    const navigate = Route.useNavigate()
    const { store: storeId, add, quote } = Route.useSearch()
    return (
      <StoreScope storeId={storeId} onStore={(id) => navigate({ search: { store: id } })}>
        {(store) => (
          <CounterPage
            store={store}
            {...(add && { add })}
            {...(quote && { quoteId: quote })}
            onAdded={() => navigate({ search: { store: store.id }, replace: true })}
          />
        )}
      </StoreScope>
    )
  },
})
