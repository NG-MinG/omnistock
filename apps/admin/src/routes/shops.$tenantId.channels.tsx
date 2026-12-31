import { createFileRoute } from '@tanstack/react-router'
import { CHANNEL_VIEWS, ChannelsPage, type ChannelView } from '@/features/channels/channels-page'
import { readPeriod } from '@/features/reports/period'
import { readStoreSearch, StoreScope, type StoreSearch } from '@/features/stores/store-scope'
import { businessDay, shiftDay } from '@/lib/format'

type Search = StoreSearch & { view?: ChannelView; from?: string; to?: string }

export const Route = createFileRoute('/shops/$tenantId/channels')({
  validateSearch: (search: Record<string, unknown>): Search => {
    const view = CHANNEL_VIEWS.find((v) => v === search.view)
    return {
      ...readStoreSearch(search),
      ...(view && { view }),
      ...(typeof search.from === 'string' && { from: search.from }),
      ...(typeof search.to === 'string' && { to: search.to }),
    }
  },
  component: () => {
    const navigate = Route.useNavigate()
    const { store: storeId, view, from, to } = Route.useSearch()
    const today = businessDay()
    return (
      <StoreScope
        storeId={storeId}
        onStore={(id) => navigate({ search: (now) => ({ ...now, store: id }) })}
      >
        {(store) => (
          <ChannelsPage
            key={store.id}
            store={store}
            view={view ?? 'owed'}
            // Sàn trả theo kỳ một hai tuần, nên mặc định xem cả tháng.
            period={readPeriod(from ?? shiftDay(today, -29), to ?? today, today)}
            onView={(next) =>
              navigate({
                search: ({ view: _, ...rest }) =>
                  next === 'owed' ? rest : { ...rest, view: next },
              })
            }
            onPeriod={(p) => navigate({ search: (now) => ({ ...now, from: p.from, to: p.to }) })}
          />
        )}
      </StoreScope>
    )
  },
})
