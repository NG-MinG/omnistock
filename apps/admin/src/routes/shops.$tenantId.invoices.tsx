import { createFileRoute } from '@tanstack/react-router'
import { INVOICE_LISTS, type InvoiceList, InvoicesPage } from '@/features/invoices/invoices-page'
import { readPeriod } from '@/features/reports/period'
import { readStoreSearch, StoreScope, type StoreSearch } from '@/features/stores/store-scope'
import { businessDay } from '@/lib/format'

type Search = StoreSearch & { view?: InvoiceList; from?: string; to?: string }

export const Route = createFileRoute('/shops/$tenantId/invoices')({
  validateSearch: (search: Record<string, unknown>): Search => {
    const view = INVOICE_LISTS.find((v) => v === search.view)
    return {
      ...readStoreSearch(search),
      ...(view && { view }),
      ...(typeof search.from === 'string' && { from: search.from }),
      ...(typeof search.to === 'string' && { to: search.to }),
    }
  },
  component: () => {
    const navigate = Route.useNavigate()
    const { store: storeId, view = 'waiting', from, to } = Route.useSearch()
    return (
      <StoreScope
        storeId={storeId}
        onStore={(id) => navigate({ search: (now) => ({ ...now, store: id }) })}
      >
        {(store) => (
          <InvoicesPage
            key={store.id}
            store={store}
            view={view}
            period={readPeriod(from, to, businessDay())}
            onView={(next) => navigate({ search: (now) => ({ ...now, view: next }) })}
            onPeriod={(p) => navigate({ search: (now) => ({ ...now, from: p.from, to: p.to }) })}
          />
        )}
      </StoreScope>
    )
  },
})
