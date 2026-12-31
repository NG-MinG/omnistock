import { createFileRoute } from '@tanstack/react-router'
import { QrCodesPage } from '@/features/selling/qr-codes-page'
import { readStoreSearch, StoreScope } from '@/features/stores/store-scope'

export const Route = createFileRoute('/shops/$tenantId/qr-codes')({
  validateSearch: readStoreSearch,
  component: () => {
    const navigate = Route.useNavigate()
    return (
      <StoreScope
        storeId={Route.useSearch().store}
        onStore={(id) => navigate({ search: { store: id } })}
      >
        {(store) => <QrCodesPage store={store} />}
      </StoreScope>
    )
  },
})
