import { createFileRoute } from '@tanstack/react-router'
import { TablePage } from '@/features/selling/table-page'
import { readStoreSearch, StoreScope, type StoreSearch } from '@/features/stores/store-scope'

/** `bill`: bill đang xem khi bàn có nhiều bill; trống là bill chính. */
type Search = { view?: 'add-items'; bill?: string }

export const Route = createFileRoute('/shops/$tenantId/tables_/$sessionId')({
  validateSearch: (search: Record<string, unknown>): StoreSearch & Search => ({
    ...readStoreSearch(search),
    ...(search.view === 'add-items' && { view: 'add-items' as const }),
    ...(typeof search.bill === 'string' && { bill: search.bill }),
  }),
  component: () => {
    const { view, bill, ...scope } = Route.useSearch()
    const { sessionId } = Route.useParams()
    const navigate = Route.useNavigate()
    return (
      <StoreScope storeId={scope.store}>
        {(store) => (
          <TablePage
            store={store}
            sessionId={sessionId}
            billId={bill}
            onBill={(id) => navigate({ search: { ...scope, ...(id && { bill: id }) } })}
            taking={view === 'add-items'}
            onTaking={(on) =>
              navigate({
                search: {
                  ...scope,
                  ...(bill && { bill }),
                  ...(on && { view: 'add-items' as const }),
                },
              })
            }
          />
        )}
      </StoreScope>
    )
  },
})
