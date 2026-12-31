import { createFileRoute } from '@tanstack/react-router'
import { TenantShell } from '@/session/tenant-shell'

export const Route = createFileRoute('/shops/$tenantId')({ component: TenantPage })

function TenantPage() {
  const { tenantId } = Route.useParams()
  // key: đổi cửa hàng là dựng lại toàn bộ, không giữ gì của cửa hàng trước.
  return <TenantShell key={tenantId} tenantId={tenantId} />
}
