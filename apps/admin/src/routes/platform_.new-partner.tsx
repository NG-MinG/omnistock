import { createFileRoute } from '@tanstack/react-router'
import { RegisterPartner } from '@/features/platform/register-tenant'

export const Route = createFileRoute('/platform_/new-partner')({ component: RegisterPartner })
