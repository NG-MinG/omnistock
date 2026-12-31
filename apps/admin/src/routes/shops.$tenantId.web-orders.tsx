import { createFileRoute } from '@tanstack/react-router'
import { readStoreSearch, StoreScope, type StoreSearch } from '@/features/stores/store-scope'
import { DriverPage } from '@/features/web-orders/driver-page'
import { WebOrdersPage } from '@/features/web-orders/web-orders-page'
import { does, useTenant } from '@/session/tenant'

export const Route = createFileRoute('/shops/$tenantId/web-orders')({
  validateSearch: (search: Record<string, unknown>): StoreSearch & { setup?: true } => ({
    ...readStoreSearch(search),
    ...(search.setup === true && { setup: true as const }),
  }),
  component: () => {
    const { store: storeId, setup } = Route.useSearch()
    const navigate = Route.useNavigate()
    const tenant = useTenant()
    const desk = does(tenant, 'OWNER', 'MANAGER', 'CASHIER', 'WAITER')
    return (
      <StoreScope
        storeId={storeId}
        onStore={(id) => navigate({ search: (now) => ({ ...now, store: id }) })}
      >
        {(store) =>
          desk ? (
            <WebOrdersPage
              key={store.id}
              store={store}
              setup={!!setup}
              onSetupClosed={() =>
                navigate({ search: ({ setup: _, ...rest }) => rest, replace: true })
              }
            />
          ) : (
            <DriverPage key={store.id} store={store} />
          )
        }
      </StoreScope>
    )
  },
})
