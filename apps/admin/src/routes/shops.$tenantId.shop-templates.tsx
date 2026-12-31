import { createFileRoute } from '@tanstack/react-router'
import { TemplatesPage } from '@/features/partner/templates-page'

export const Route = createFileRoute('/shops/$tenantId/shop-templates')({
  component: TemplatesPage,
})
