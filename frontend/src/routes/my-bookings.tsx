import { useQuery } from '@tanstack/react-query'
import { createFileRoute, Link } from '@tanstack/react-router'
import { CalendarHeart, ChevronRight } from 'lucide-react'
import type { BookingDetail } from '@/api/contract'
import { queries } from '@/api/queries'
import { SiteHeader } from '@/components/site-header'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { EmptyState, ErrorState } from '@/components/ui/states'
import { requireRole } from '@/features/auth/guards'
import { formatDay, formatTime } from '@/lib/format'
import { useNow } from '@/lib/use-now'
import { DEMO_SLUG } from '@/mocks/demo-accounts'

export const Route = createFileRoute('/my-bookings')({
  beforeLoad: ({ location }) => {
    requireRole(['customer'], location.href)
  },
  head: () => ({ meta: [{ title: 'My bookings' }] }),
  component: MyBookingsPage,
})

function MyBookingsPage() {
  const query = useQuery(queries.myBookings())
  const now = useNow()
  const sorted = (query.data ?? []).toSorted((a, b) =>
    a.booking.startsAt.localeCompare(b.booking.startsAt),
  )
  const isUpcoming = ({ booking }: BookingDetail) =>
    booking.status === 'confirmed' && Date.parse(booking.endsAt) > now
  const upcoming = sorted.filter(isUpcoming)
  const past = sorted.filter((detail) => !isUpcoming(detail)).reverse()
  // Book again where they last went. A new account starts at the demo salon.
  const lastVisited = upcoming.at(-1) ?? past[0]
  const bookAt = lastVisited?.business.slug ?? DEMO_SLUG

  return (
    <>
      <SiteHeader />
      <main className="mx-auto w-full max-w-2xl px-4 pt-6 pb-16 sm:px-6 sm:pt-10">
        <h1 className="text-3xl font-bold">My bookings</h1>
        {query.isPending ? (
          <div className="mt-8 grid gap-3" role="status">
            <span className="sr-only">Loading your bookings</span>
            <Skeleton className="h-24" />
            <Skeleton className="h-24" />
          </div>
        ) : query.isError ? (
          <ErrorState error={query.error} onRetry={() => void query.refetch()} />
        ) : sorted.length === 0 ? (
          <EmptyState
            icon={CalendarHeart}
            title="No bookings yet"
            description="Book while logged in and your appointments show up here."
            action={
              <Button asChild>
                <Link to="/b/$slug" params={{ slug: bookAt }}>
                  Book at the demo salon
                </Link>
              </Button>
            }
          />
        ) : (
          <>
            <section aria-labelledby="upcoming" className="mt-8">
              <h2 id="upcoming" className="font-semibold">
                Coming up
              </h2>
              {upcoming.length > 0 ? (
                <BookingList items={upcoming} />
              ) : (
                <p className="mt-2 text-muted-foreground">Nothing booked right now.</p>
              )}
              <Button className="mt-4" asChild>
                <Link to="/b/$slug" params={{ slug: bookAt }}>
                  Book at {lastVisited?.business.name}
                </Link>
              </Button>
            </section>
            {past.length > 0 && (
              <section aria-labelledby="past" className="mt-10">
                <h2 id="past" className="font-semibold">
                  Earlier
                </h2>
                <BookingList items={past} />
              </section>
            )}
          </>
        )}
      </main>
    </>
  )
}

const pastLabels = { completed: null, confirmed: null, no_show: 'Missed', cancelled: 'Cancelled' }

function BookingList({ items }: { items: BookingDetail[] }) {
  return (
    <ul className="mt-3 divide-y overflow-hidden rounded-lg border bg-surface">
      {items.map(({ booking, business }) => (
        <li key={booking.id}>
          <Link
            to="/bookings/$id"
            params={{ id: booking.id }}
            className="flex items-center gap-4 p-4 -outline-offset-2 transition-colors hover:bg-sunken sm:px-5"
          >
            <span className="w-14 shrink-0 text-center">
              <span className="block text-sm text-muted-foreground">
                {formatDay(booking.startsAt, business.timeZone, 'weekdayShort')}
              </span>
              <span className="block font-semibold">
                {formatDay(booking.startsAt, business.timeZone, 'dayMonth')}
              </span>
            </span>
            <span className="min-w-0 flex-1 border-l pl-4">
              <span className="block font-semibold">
                {booking.serviceName}, {formatTime(booking.startsAt, business.timeZone)}
              </span>
              <span className="block text-sm text-muted-foreground">
                {booking.staffName} at {business.name}
              </span>
            </span>
            {pastLabels[booking.status] && (
              <span className="text-sm text-muted-foreground">{pastLabels[booking.status]}</span>
            )}
            <ChevronRight className="size-5 shrink-0 text-muted-foreground" aria-hidden />
          </Link>
        </li>
      ))}
    </ul>
  )
}
