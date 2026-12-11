import { createFileRoute, Link, Outlet, useNavigate } from '@tanstack/react-router'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import {
  CalendarDays,
  Clock,
  ExternalLink,
  LayoutDashboard,
  LogOut,
  Settings,
  Tag,
  Users,
  type LucideIcon,
} from 'lucide-react'
import { useEffect } from 'react'
import type { User } from '@/api/contract'
import { useLiveBusiness } from '@/api/live'
import { queries } from '@/api/queries'
import { clearSession, useSession } from '@/api/session'
import { Logo } from '@/components/logo'
import { ThemeToggle } from '@/components/theme-toggle'
import { Button } from '@/components/ui/button'
import { requireRole } from '@/features/auth/guards'

export const Route = createFileRoute('/app')({
  beforeLoad: ({ location }) => ({ user: requireRole(['owner', 'staff'], location.href) }),
  component: WorkspaceLayout,
})

interface NavItem {
  to: string
  label: string
  icon: LucideIcon
}

function navFor(user: User): NavItem[] {
  if (user.role === 'staff') {
    return [
      { to: '/app/calendar', label: 'Calendar', icon: CalendarDays },
      { to: `/app/team/${user.staffId ?? ''}`, label: 'My hours', icon: Clock },
    ]
  }
  return [
    { to: '/app/dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { to: '/app/calendar', label: 'Calendar', icon: CalendarDays },
    { to: '/app/services', label: 'Services', icon: Tag },
    { to: '/app/team', label: 'Team', icon: Users },
    { to: '/app/settings', label: 'Settings', icon: Settings },
  ]
}

function WorkspaceLayout() {
  const { user } = Route.useRouteContext()
  const session = useSession()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const business = useQuery(queries.business()).data
  useLiveBusiness(business?.slug)
  const items = navFor(user)

  // Covers logging out here, in another tab, or an expired session.
  useEffect(() => {
    if (session) return
    queryClient.clear()
    void navigate({ to: '/login' })
  }, [session, navigate, queryClient])

  if (!session) return null

  const bookingPageLink = business && (
    <a
      href={`/b/${business.slug}`}
      target="_blank"
      rel="noreferrer"
      className="flex min-h-11 items-center gap-3 rounded-md px-3 text-sm font-medium whitespace-nowrap text-muted-foreground transition-colors hover:bg-sunken hover:text-foreground"
    >
      <ExternalLink className="size-5 shrink-0" aria-hidden />
      <span className="max-[24rem]:sr-only">
        Booking page
        <span className="sr-only"> (opens in a new tab)</span>
      </span>
    </a>
  )

  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[15rem_minmax(0,1fr)]">
      <a
        href="#content"
        className="sr-only z-50 rounded-md bg-primary px-4 py-3 font-semibold text-primary-foreground focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
      >
        Skip to content
      </a>

      {/* Desktop sidebar */}
      <aside className="sticky top-0 hidden h-dvh flex-col border-r bg-surface p-4 lg:flex">
        <div className="px-2 pt-1 pb-6">
          <Logo />
        </div>
        <nav aria-label="Workspace" className="grid gap-1">
          {items.map(({ to, label, icon: Icon }) => (
            <Link
              key={to}
              to={to}
              className="flex min-h-11 items-center gap-3 rounded-md px-3 text-sm font-medium text-muted-foreground transition-colors hover:bg-sunken hover:text-foreground data-[status=active]:bg-primary-soft data-[status=active]:text-primary-soft-foreground"
            >
              <Icon className="size-5" aria-hidden />
              {label}
            </Link>
          ))}
        </nav>
        <div className="mt-auto grid grid-cols-[minmax(0,1fr)] gap-3">
          {bookingPageLink}
          <div className="flex items-center border-t pt-3">
            <div className="min-w-0 flex-1 px-2">
              <p className="truncate text-sm font-medium">{user.name}</p>
              <p className="truncate text-sm text-muted-foreground">{business?.name ?? ' '}</p>
            </div>
            <ThemeToggle />
            <LogOutButton />
          </div>
        </div>
      </aside>

      {/* Phone and tablet bars */}
      <header className="flex h-14 items-center justify-between border-b bg-surface px-4 lg:hidden">
        <Logo />
        <div className="flex items-center">
          {bookingPageLink}
          <ThemeToggle />
          <LogOutButton />
        </div>
      </header>

      <main id="content" className="min-w-0 px-4 pt-6 pb-28 sm:px-6 lg:px-10 lg:pt-9 lg:pb-12">
        <Outlet />
      </main>

      <nav
        aria-label="Workspace"
        className="fixed inset-x-0 bottom-0 z-30 flex border-t bg-surface pb-[env(safe-area-inset-bottom)] lg:hidden"
      >
        {items.map(({ to, label, icon: Icon }) => (
          <Link
            key={to}
            to={to}
            className="flex min-h-16 flex-1 flex-col items-center justify-center gap-1 text-xs font-medium text-muted-foreground data-[status=active]:text-primary"
          >
            <Icon className="size-5" aria-hidden />
            {label}
          </Link>
        ))}
      </nav>
    </div>
  )
}

function LogOutButton() {
  return (
    <Button variant="ghost" size="icon" aria-label="Log out" onClick={clearSession}>
      <LogOut className="size-5" aria-hidden />
    </Button>
  )
}
