import { Link, useNavigate } from '@tanstack/react-router'
import { clearSession, useSession } from '@/api/session'
import { Logo } from './logo'
import { ThemeToggle } from './theme-toggle'
import { Button } from './ui/button'

/** Header for everything outside the business workspace. */
export function SiteHeader() {
  const session = useSession()
  const navigate = useNavigate()
  const role = session?.user.role

  return (
    <header className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
      <Logo />
      <nav aria-label="Account" className="flex items-center gap-1">
        <ThemeToggle />
        {!session && (
          <Button variant="ghost" asChild>
            <Link to="/login">Log in</Link>
          </Button>
        )}
        {role === 'customer' && (
          <>
            <Button variant="ghost" asChild>
              <Link to="/my-bookings">My bookings</Link>
            </Button>
            <Button
              variant="ghost"
              onClick={() => {
                clearSession()
                void navigate({ to: '/' })
              }}
            >
              Log out
            </Button>
          </>
        )}
        {(role === 'owner' || role === 'staff') && (
          <Button variant="ghost" asChild>
            <Link to="/app">Workspace</Link>
          </Button>
        )}
      </nav>
    </header>
  )
}
