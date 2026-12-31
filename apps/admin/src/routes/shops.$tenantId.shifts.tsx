import { createFileRoute } from '@tanstack/react-router'
import { CASH_PARTS, type CashPart, ShiftPage } from '@/features/cash/shift-page'
import { readStoreSearch, StoreScope, type StoreSearch } from '@/features/stores/store-scope'

export const Route = createFileRoute('/shops/$tenantId/shifts')({
  validateSearch: (search: Record<string, unknown>): StoreSearch & { view?: CashPart } => {
    const view = CASH_PARTS.find((v) => v === search.view)
    return { ...readStoreSearch(search), ...(view && { view }) }
  },
  component: () => {
    const navigate = Route.useNavigate()
    const search = Route.useSearch()
    return (
      <StoreScope
        storeId={search.store}
        onStore={(id) => navigate({ search: (now) => ({ ...now, store: id }) })}
      >
        {(store) => (
          <ShiftPage
            store={store}
            view={search.view ?? 'shift'}
            onView={(view) =>
              navigate({
                search: ({ view: _, ...rest }) => (view === 'shift' ? rest : { ...rest, view }),
              })
            }
          />
        )}
      </StoreScope>
    )
  },
})
