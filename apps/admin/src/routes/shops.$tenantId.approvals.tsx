import { createFileRoute } from '@tanstack/react-router'
import { ApprovalsPage } from '@/features/cash/approvals-page'
import { readStoreSearch, StoreScope } from '@/features/stores/store-scope'

export const Route = createFileRoute('/shops/$tenantId/approvals')({
  validateSearch: readStoreSearch,
  component: () => {
    const navigate = Route.useNavigate()
    return (
      <StoreScope
        storeId={Route.useSearch().store}
        onStore={(id) => navigate({ search: { store: id } })}
      >
        {(store) => <ApprovalsPage store={store} />}
      </StoreScope>
    )
  },
})
