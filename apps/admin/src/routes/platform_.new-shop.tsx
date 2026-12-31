import { createFileRoute } from '@tanstack/react-router'
import { RegisterTenant } from '@/features/platform/register-tenant'

export const Route = createFileRoute('/platform_/new-shop')({ component: RegisterTenant })
