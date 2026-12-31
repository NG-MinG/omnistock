import { createFileRoute } from '@tanstack/react-router'
import { PartnerShopsPage } from '@/features/partner/shops-page'

export const Route = createFileRoute('/shops/$tenantId/managed-shops')({
  component: PartnerShopsPage,
})
