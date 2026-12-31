import { createFileRoute } from '@tanstack/react-router'
import { TipPage } from '@/features/risk/tip-page'
import { readStoreSearch, StoreScope } from '@/features/stores/store-scope'

export const Route = createFileRoute('/shops/$tenantId/tips')({
  validateSearch: readStoreSearch,
  component: () => {
    const navigate = Route.useNavigate()
    return (
      <StoreScope
        storeId={Route.useSearch().store}
        onStore={(id) => navigate({ search: { store: id } })}
      >
        {(store) => <TipPage store={store} />}
      </StoreScope>
    )
  },
})
