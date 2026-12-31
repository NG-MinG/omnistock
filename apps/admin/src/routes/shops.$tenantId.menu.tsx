import { createFileRoute } from '@tanstack/react-router'
import { MenuPage, type MenuSearch } from '@/features/menu/menu-page'

const text = (value: unknown) => (typeof value === 'string' && value ? value : undefined)

export const Route = createFileRoute('/shops/$tenantId/menu')({
  validateSearch: (search: Record<string, unknown>): MenuSearch => {
    const store = text(search.store)
    const find = text(search.q)
    const filter = text(search.filter)
    return {
      ...(store && { store: store }),
      ...((search.view === 'options' || search.view === 'buffets') && { view: search.view }),
      ...(find && { q: find }),
      ...(filter && { filter: filter }),
    }
  },
  component: () => {
    const navigate = Route.useNavigate()
    return (
      <MenuPage
        search={Route.useSearch()}
        onSearch={(change, replace = false) => navigate({ search: change, replace })}
      />
    )
  },
})
