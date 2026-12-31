import { createFileRoute } from '@tanstack/react-router'
import { OFFER_VIEWS, OffersPage, type OfferView } from '@/features/offers/offers-page'
import { PROGRAM_PARTS, type ProgramPart } from '@/features/offers/program-editor'
import { readStoreSearch, StoreScope, type StoreSearch } from '@/features/stores/store-scope'

export const Route = createFileRoute('/shops/$tenantId/offers')({
  validateSearch: (
    search: Record<string, unknown>,
  ): StoreSearch & { view?: OfferView; part?: ProgramPart } => {
    const view = OFFER_VIEWS.find((v) => v === search.view)
    const part = PROGRAM_PARTS.find((p) => p === search.part)
    return { ...readStoreSearch(search), ...(view && { view: view }), ...(part && { part }) }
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
          <OffersPage
            store={store}
            view={search.view ?? 'voucher'}
            part={search.part}
            onPartClosed={() => navigate({ search: ({ part: _, ...rest }) => rest, replace: true })}
            onView={(view) =>
              navigate({
                search: ({ view: _, part: __, ...rest }) =>
                  view === 'voucher' ? rest : { ...rest, view: view },
              })
            }
          />
        )}
      </StoreScope>
    )
  },
})
