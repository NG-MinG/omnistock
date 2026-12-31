import { createFileRoute } from '@tanstack/react-router'
import { AppointmentsPage } from '@/features/appointments/appointments-page'
import { readStoreSearch, StoreScope, type StoreSearch } from '@/features/stores/store-scope'
import { businessDay } from '@/lib/format'

export const Route = createFileRoute('/shops/$tenantId/appointments')({
  validateSearch: (search: Record<string, unknown>): StoreSearch & { date?: string } => ({
    ...readStoreSearch(search),
    ...(typeof search.date === 'string' &&
      /^\d{4}-\d{2}-\d{2}$/.test(search.date) &&
      !Number.isNaN(Date.parse(search.date)) && { date: search.date }),
  }),
  component: () => {
    const { store: storeId, date } = Route.useSearch()
    const navigate = Route.useNavigate()
    return (
      <StoreScope
        storeId={storeId}
        onStore={(id) => navigate({ search: (now) => ({ ...now, store: id }) })}
      >
        {(store) => (
          <AppointmentsPage
            key={store.id}
            store={store}
            date={date ?? businessDay()}
            onDate={(day) => navigate({ search: (now) => ({ ...now, date: day }) })}
          />
        )}
      </StoreScope>
    )
  },
})
