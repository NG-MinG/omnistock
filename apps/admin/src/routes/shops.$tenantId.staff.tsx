import { createFileRoute } from '@tanstack/react-router'
import { StaffPage, type StaffView } from '@/features/people/staff-page'

export const Route = createFileRoute('/shops/$tenantId/staff')({
  validateSearch: (search: Record<string, unknown>): { view?: StaffView } =>
    search.view === 'rights' ? { view: 'rights' } : {},
  component: () => {
    const navigate = Route.useNavigate()
    const { view = 'people' } = Route.useSearch()
    return (
      <StaffPage
        view={view}
        onView={(next) => navigate({ search: next === 'rights' ? { view: next } : {} })}
      />
    )
  },
})
