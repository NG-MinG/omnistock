import { createFileRoute } from '@tanstack/react-router'
import { CommissionsPage } from '@/features/partner/commissions-page'

export const Route = createFileRoute('/shops/$tenantId/commissions')({
  component: CommissionsPage,
})
