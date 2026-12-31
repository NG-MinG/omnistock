import { createFileRoute } from '@tanstack/react-router'
import { CustomersPage } from '@/features/customers/customers-page'
import { readStoreSearch, StoreScope } from '@/features/stores/store-scope'

export const Route = createFileRoute('/shops/$tenantId/customers')({
  validateSearch: readStoreSearch,
  component: () => {
    const navigate = Route.useNavigate()
    return (
      <StoreScope
        storeId={Route.useSearch().store}
        onStore={(id) => navigate({ search: { store: id } })}
      >
        {(store) => <CustomersPage store={store} />}
      </StoreScope>
    )
  },
})
