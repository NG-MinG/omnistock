import { createFileRoute } from '@tanstack/react-router'
import { NoAccess } from '@/components/page-states'
import { type AuditFilter, AuditPage } from '@/features/audit/audit-page'
import { GROUP_NAMES } from '@/features/audit/audit-text'
import { readPeriod } from '@/features/reports/period'
import { calendarDay } from '@/lib/format'
import { does, useTenant } from '@/session/tenant'

type Search = { from?: string; to?: string } & AuditFilter

export const Route = createFileRoute('/shops/$tenantId/audit')({
  validateSearch: (search: Record<string, unknown>): Search => {
    const group = (Object.keys(GROUP_NAMES) as (keyof typeof GROUP_NAMES)[]).find(
      (g) => g === search.group,
    )
    return {
      ...(typeof search.from === 'string' && { from: search.from }),
      ...(typeof search.to === 'string' && { to: search.to }),
      ...(typeof search.actor === 'string' &&
        /^[\w-]{2,36}$/.test(search.actor) && { actor: search.actor }),
      ...(group && { group }),
    }
  },
  component: () => {
    const { from, to, ...filter } = Route.useSearch()
    const navigate = Route.useNavigate()
    if (!does(useTenant(), 'OWNER')) return <NoAccess />
    return (
      <AuditPage
        period={readPeriod(from, to, calendarDay())}
        filter={filter}
        onPeriod={(next) => navigate({ search: (now) => ({ ...now, ...next }) })}
        onFilter={(next) =>
          navigate({
            search: (now) => ({
              ...(now.from && { from: now.from }),
              ...(now.to && { to: now.to }),
              ...next,
            }),
          })
        }
      />
    )
  },
})
