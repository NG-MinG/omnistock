import { createFileRoute } from '@tanstack/react-router'
import { DayPage } from '@/features/cash/day-page'
import { readStoreSearch, StoreScope, type StoreSearch } from '@/features/stores/store-scope'
import { businessDay } from '@/lib/format'

export const Route = createFileRoute('/shops/$tenantId/today')({
  validateSearch: (search: Record<string, unknown>): StoreSearch & { date?: string } => ({
    ...readStoreSearch(search),
    ...(typeof search.date === 'string' &&
      /^\d{4}-\d{2}-\d{2}$/.test(search.date) &&
      !Number.isNaN(Date.parse(search.date)) && { date: search.date }),
  }),
  component: () => {
    const { date } = Route.useSearch()
    const navigate = Route.useNavigate()
    return (
      <StoreScope
        storeId={Route.useSearch().store}
        onStore={(id) => navigate({ search: (now) => ({ ...now, store: id }) })}
      >
        {(store) => (
          <DayPage
            store={store}
            date={date ?? businessDay()}
            onDate={(date) => navigate({ search: (now) => ({ ...now, date: date }) })}
          />
        )}
      </StoreScope>
    )
  },
})
