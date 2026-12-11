import { createFileRoute, redirect } from '@tanstack/react-router'
import { homeFor } from '@/features/auth/guards'

export const Route = createFileRoute('/app/')({
  beforeLoad: ({ context }) => {
    throw redirect({ to: homeFor(context.user.role) })
  },
})
