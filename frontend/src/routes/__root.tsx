import type { QueryClient } from '@tanstack/react-query'
import { createRootRouteWithContext, HeadContent, Link, Outlet } from '@tanstack/react-router'
import { CalendarX2 } from 'lucide-react'
import { MotionConfig } from 'motion/react'
import { Toaster } from 'sonner'
import { SiteHeader } from '@/components/site-header'
import { Button } from '@/components/ui/button'
import { EmptyState, ErrorState } from '@/components/ui/states'
import { useTheme } from '@/lib/theme'

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: () => ({ meta: [{ title: 'SlotWise' }] }),
  component: Root,
  notFoundComponent: NotFound,
  errorComponent: ({ error, reset }) => (
    <main className="grid min-h-dvh place-items-center">
      <ErrorState error={error} onRetry={reset} />
    </main>
  ),
})

function Root() {
  const { dark } = useTheme()
  return (
    <MotionConfig reducedMotion="user">
      <HeadContent />
      <Outlet />
      <Toaster
        theme={dark ? 'dark' : 'light'}
        position="bottom-center"
        // Above the phone navigation bar.
        mobileOffset={{ bottom: 80 }}
        toastOptions={{
          style: {
            background: 'var(--surface)',
            color: 'var(--foreground)',
            borderColor: 'var(--border)',
            fontFamily: 'inherit',
          },
        }}
      />
    </MotionConfig>
  )
}

function NotFound() {
  return (
    <>
      <SiteHeader />
      <main>
        <EmptyState
          icon={CalendarX2}
          title="There’s no page here"
          description="The link may be old or mistyped. Check it, or start from the home page."
          action={
            <Button asChild>
              <Link to="/">Go to the home page</Link>
            </Button>
          }
        />
      </main>
    </>
  )
}
