import { createFileRoute } from '@tanstack/react-router'
import { CounterPage } from '@/features/counter/counter-page'
import { readStoreSearch, StoreScope, type StoreSearch } from '@/features/stores/store-scope'

export const Route = createFileRoute('/shops/$tenantId/counter')({
  /** `add`: hàng điền sẵn vào giỏ, ví dụ dịch vụ của một lịch hẹn. `quote`: giao theo báo giá. `appointment`: đơn của lịch hẹn này. */
  validateSearch: (
    search: Record<string, unknown>,
  ): StoreSearch & { add?: string; worker?: string; quote?: string; appointment?: string } => ({
    ...readStoreSearch(search),
    ...(typeof search.add === 'string' && search.add && { add: search.add }),
    ...(typeof search.worker === 'string' && search.worker && { worker: search.worker }),
    ...(typeof search.quote === 'string' && search.quote && { quote: search.quote }),
    ...(typeof search.appointment === 'string' &&
      search.appointment && { appointment: search.appointment }),
  }),
  component: () => {
    const navigate = Route.useNavigate()
    const { store: storeId, add, worker, quote, appointment } = Route.useSearch()
    return (
      <StoreScope storeId={storeId} onStore={(id) => navigate({ search: { store: id } })}>
        {(store) => (
          <CounterPage
            store={store}
            {...(add && { add })}
            {...(worker && { worker })}
            {...(quote && { quoteId: quote })}
            {...(appointment && { appointmentId: appointment })}
            onAdded={() => navigate({ search: { store: store.id }, replace: true })}
          />
        )}
      </StoreScope>
    )
  },
})
