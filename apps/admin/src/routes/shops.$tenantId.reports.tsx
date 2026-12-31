import { createFileRoute } from '@tanstack/react-router'
import { readPeriod } from '@/features/reports/period'
import { PARTS, type Part, ReportPage } from '@/features/reports/report-page'
import { readStoreSearch, StoreScope, type StoreSearch } from '@/features/stores/store-scope'
import { businessDay } from '@/lib/format'

type Search = StoreSearch & { from?: string; to?: string; view?: Part }

export const Route = createFileRoute('/shops/$tenantId/reports')({
  validateSearch: (search: Record<string, unknown>): Search => {
    const view = PARTS.find((p) => p === search.view)
    return {
      ...readStoreSearch(search),
      ...(typeof search.from === 'string' && { from: search.from }),
      ...(typeof search.to === 'string' && { to: search.to }),
      ...(view && { view }),
    }
  },
  component: () => {
    const { from, to, view, ...scope } = Route.useSearch()
    const navigate = Route.useNavigate()
    return (
      <StoreScope
        storeId={scope.store}
        onStore={(id) => navigate({ search: (now) => ({ ...now, store: id }) })}
      >
        {(store) => (
          <ReportPage
            key={store.id}
            store={store}
            period={readPeriod(from, to, businessDay())}
            part={view ?? 'overview'}
            onPeriod={({ from, to }) =>
              navigate({ search: (now) => ({ ...now, from: from, to: to }) })
            }
            onPart={(part) => navigate({ search: (now) => ({ ...now, view: part }) })}
          />
        )}
      </StoreScope>
    )
  },
})
