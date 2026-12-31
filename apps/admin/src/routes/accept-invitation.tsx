import { createFileRoute } from '@tanstack/react-router'
import { AcceptInvitation } from '@/features/people/accept-invitation'

export const Route = createFileRoute('/accept-invitation')({ component: AcceptInvitation })
