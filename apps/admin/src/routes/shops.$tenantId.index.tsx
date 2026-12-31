import { createFileRoute, Navigate } from '@tanstack/react-router'
import { LoadingPage } from '@/components/page-states'
import { useHome } from '@/session/rules'
import { useTenant } from '@/session/tenant'

export const Route = createFileRoute('/shops/$tenantId/')({
  component: () => {
    const tenant = useTenant()
    const home = useHome()
    if (!home) return <LoadingPage />
    return <Navigate to={home} params={{ tenantId: tenant.id }} replace />
  },
})
