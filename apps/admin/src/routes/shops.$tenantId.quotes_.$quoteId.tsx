import { createFileRoute } from '@tanstack/react-router'
import { NoAccess } from '@/components/page-states'
import { QuotePage } from '@/features/quotes/quote-page'
import { readStoreSearch, StoreScope } from '@/features/stores/store-scope'
import { can } from '@/session/rights'
import { useTenant } from '@/session/tenant'

export const Route = createFileRoute('/shops/$tenantId/quotes_/$quoteId')({
  validateSearch: readStoreSearch,
  component: () => {
    const { store: storeId } = Route.useSearch()
    const { quoteId } = Route.useParams()
    const tenant = useTenant()
    if (!can(tenant, 'QUOTE')) return <NoAccess />
    return (
      <StoreScope storeId={storeId}>
        {(store) => <QuotePage key={quoteId} store={store} quoteId={quoteId} />}
      </StoreScope>
    )
  },
})
