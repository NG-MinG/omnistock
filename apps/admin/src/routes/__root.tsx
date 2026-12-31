import { createRootRouteWithContext } from '@tanstack/react-router'
import type { Account } from '@/session/session'

export const Route = createRootRouteWithContext<{ account: Account }>()()
