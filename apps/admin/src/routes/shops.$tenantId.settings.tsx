import { createFileRoute } from '@tanstack/react-router'
import { HISTORY_FILTERS } from '@/features/settings/history-page'
import { PARTS } from '@/features/settings/parts'
import { SettingsPage, type SettingsSearch } from '@/features/settings/settings-page'

export const Route = createFileRoute('/shops/$tenantId/settings')({
  validateSearch: (search: Record<string, unknown>): SettingsSearch => {
    const part = PARTS.find((p) => p === search.part)
    const of = HISTORY_FILTERS.find((f) => f === search.of)
    return {
      ...(typeof search.store === 'string' && search.store && { store: search.store }),
      ...(part && { part }),
      ...(search.view === 'history' && { view: 'history' as const }),
      ...(of && { of }),
    }
  },
  component: () => {
    const navigate = Route.useNavigate()
    return (
      <SettingsPage
        search={Route.useSearch()}
        onSearch={(change) => navigate({ search: change, replace: true })}
      />
    )
  },
})
