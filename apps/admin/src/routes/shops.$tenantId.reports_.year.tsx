import { createFileRoute } from '@tanstack/react-router'
import { RevenueYearPage } from '@/features/reports/revenue-year'
import { businessDay } from '@/lib/format'

export const Route = createFileRoute('/shops/$tenantId/reports_/year')({
  validateSearch: (search: Record<string, unknown>): { year?: number } => {
    const now = Number(businessDay().slice(0, 4))
    return search.year === now - 1 ? { year: now - 1 } : {}
  },
  component: () => {
    const { year } = Route.useSearch()
    const navigate = Route.useNavigate()
    const now = Number(businessDay().slice(0, 4))
    return (
      <RevenueYearPage
        year={year ?? now}
        onYear={(y) => navigate({ search: y === now ? {} : { year: y } })}
      />
    )
  },
})
