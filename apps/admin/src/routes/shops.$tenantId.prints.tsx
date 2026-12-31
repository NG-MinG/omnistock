import { createFileRoute } from '@tanstack/react-router'
import { KIND_NAMES, type PrintKind } from '@/features/printing/labels'
import type { LogFilter } from '@/features/printing/print-log'
import { type PrintPart, PrintsPage } from '@/features/printing/prints-page'
import { readStoreSearch, StoreScope, type StoreSearch } from '@/features/stores/store-scope'

type Search = StoreSearch & LogFilter & { view?: PrintPart }

const isKind = (v: unknown): v is PrintKind => typeof v === 'string' && Object.hasOwn(KIND_NAMES, v)

export const Route = createFileRoute('/shops/$tenantId/prints')({
  validateSearch: (search: Record<string, unknown>): Search => ({
    ...readStoreSearch(search),
    ...((search.view === 'log' || search.view === 'templates') && { view: search.view }),
    ...(isKind(search.kind) && { kind: search.kind }),
    ...(typeof search.by === 'string' && /^[\da-f-]{36}$/.test(search.by) && { by: search.by }),
    ...(search.again === true && { again: true as const }),
  }),
  component: () => {
    const navigate = Route.useNavigate()
    const { store: storeId, view, ...filter } = Route.useSearch()
    return (
      <StoreScope storeId={storeId} onStore={(id) => navigate({ search: { store: id } })}>
        {(store) => (
          <PrintsPage
            key={store.id}
            store={store}
            view={view}
            onView={(next) =>
              navigate({
                search: (now) => ({ ...(now.store && { store: now.store }), view: next }),
              })
            }
            filter={filter}
            onFilter={(next) =>
              navigate({
                search: (now) => ({
                  ...(now.store && { store: now.store }),
                  ...(now.view && { view: now.view }),
                  ...next,
                }),
                replace: true,
              })
            }
          />
        )}
      </StoreScope>
    )
  },
})
