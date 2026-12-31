import { createFileRoute } from '@tanstack/react-router'
import { AlertsPage } from '@/features/risk/alerts-page'
import { readStoreSearch, StoreScope } from '@/features/stores/store-scope'

export const Route = createFileRoute('/shops/$tenantId/alerts')({
  validateSearch: readStoreSearch,
  component: () => {
    const navigate = Route.useNavigate()
    return (
      <StoreScope
        storeId={Route.useSearch().store}
        onStore={(id) => navigate({ search: { store: id } })}
      >
        {(store) => <AlertsPage store={store} />}
      </StoreScope>
    )
  },
})
