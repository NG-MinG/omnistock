import { createFileRoute } from '@tanstack/react-router'
import { NoAccess } from '@/components/page-states'
import { readStoreSearch, StoreScope } from '@/features/stores/store-scope'
import { ChatOrderPage } from '@/features/web-orders/chat-order-page'
import { can } from '@/session/rights'
import { useTenant } from '@/session/tenant'

export const Route = createFileRoute('/shops/$tenantId/chat-order')({
  validateSearch: readStoreSearch,
  component: () => {
    const { store: storeId } = Route.useSearch()
    if (!can(useTenant(), 'WEB_ORDER')) return <NoAccess />
    return <StoreScope storeId={storeId}>{(store) => <ChatOrderPage store={store} />}</StoreScope>
  },
})
