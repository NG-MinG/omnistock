import { createFileRoute } from '@tanstack/react-router'
import { TenantPicker } from '@/features/people/tenant-picker'

export const Route = createFileRoute('/')({ component: TenantPicker })
