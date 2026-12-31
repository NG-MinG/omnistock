import { createFileRoute } from '@tanstack/react-router'
import { PilotRequestsPage } from '@/features/platform/pilot-requests-page'

export const Route = createFileRoute('/platform_/pilot-requests')({ component: PilotRequestsPage })
