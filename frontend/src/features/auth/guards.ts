import { redirect } from '@tanstack/react-router'
import type { Role, User } from '@/api/contract'
import { getSession } from '@/api/session'

/** Where each role lands after logging in. */
export const homeFor = (role: Role) =>
  role === 'owner' ? '/app/dashboard' : role === 'staff' ? '/app/calendar' : '/my-bookings'

/** For `beforeLoad`. The server checks roles too; this only picks the right screen. */
export function requireRole(roles: Role[], href: string): User {
  const user = getSession()?.user
  if (!user) throw redirect({ to: '/login', search: { redirect: href } })
  if (!roles.includes(user.role)) throw redirect({ to: homeFor(user.role) })
  return user
}

export function redirectIfLoggedIn() {
  const user = getSession()?.user
  if (user) throw redirect({ to: homeFor(user.role) })
}
