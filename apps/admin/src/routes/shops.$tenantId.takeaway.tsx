import { createFileRoute } from '@tanstack/react-router'
import { NoAccess } from '@/components/page-states'
import { TakeawayPage } from '@/features/orders/takeaway-page'
import { readStoreSearch, StoreScope } from '@/features/stores/store-scope'
import { can } from '@/session/rights'
import { useTenant } from '@/session/tenant'

export const Route = createFileRoute('/shops/$tenantId/takeaway')({
  validateSearch: readStoreSearch,
  component: () => {
    const { store: storeId } = Route.useSearch()
    if (!can(useTenant(), 'ORDER')) return <NoAccess />
    return <StoreScope storeId={storeId}>{(store) => <TakeawayPage store={store} />}</StoreScope>
  },
})
