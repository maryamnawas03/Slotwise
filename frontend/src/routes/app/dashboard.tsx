import { useQuery } from '@tanstack/react-query'
import { createFileRoute, Link } from '@tanstack/react-router'
import { Check, ChevronRight } from 'lucide-react'
import type { ReactNode } from 'react'
import type { Booking, Dashboard } from '@/api/contract'
import { queries } from '@/api/queries'
import { PageHeader } from '@/components/page-header'
import { Skeleton } from '@/components/ui/skeleton'
import { ErrorState } from '@/components/ui/states'
import { addDays, toLocalDate } from '@/domain/time'
import { requireRole } from '@/features/auth/guards'
import { BusyHours } from '@/features/dashboard/busy-hours'
import { formatRate, NoShowChart, noShowRate } from '@/features/dashboard/no-show-chart'
import { SharePanel } from '@/features/dashboard/share-panel'
import { WeekChart } from '@/features/dashboard/week-chart'
import { formatDate, formatHour, formatPrice, formatTime } from '@/lib/format'
import { useNow } from '@/lib/use-now'
import { cn } from '@/lib/utils'

export const Route = createFileRoute('/app/dashboard')({
  beforeLoad: ({ location }) => {
    requireRole(['owner'], location.href)
  },
  head: () => ({ meta: [{ title: 'Dashboard' }] }),
  component: DashboardPage,
})

const MONDAY = '2026-01-05'

function DashboardPage() {
  const now = useNow()
  const business = useQuery(queries.business()).data
  const dashboard = useQuery(queries.dashboard())
  const services = useQuery(queries.services()).data
  const staff = useQuery(queries.staff()).data
  const today = toLocalDate(now, business?.timeZone ?? 'UTC')
  const todaysBookings = useQuery({
    ...queries.bookings({ from: today, days: 1 }),
    enabled: business !== undefined,
  }).data

  if (dashboard.isError) {
    return <ErrorState error={dashboard.error} onRetry={() => void dashboard.refetch()} />
  }
  if (!dashboard.data || !business || !services || !staff || !todaysBookings) {
    return (
      <div role="status">
        <span className="sr-only">Loading dashboard</span>
        <Skeleton className="h-10 w-56" />
        <div className="mt-6 grid gap-5 xl:grid-cols-3">
          <Skeleton className="h-96 rounded-xl xl:col-span-2" />
          <Skeleton className="h-96 rounded-xl" />
          <Skeleton className="h-80 rounded-xl xl:col-span-2" />
          <Skeleton className="h-80 rounded-xl" />
        </div>
      </div>
    )
  }

  const hasHistory = dashboard.data.busiestHours.length > 0
  const hasBookings =
    hasHistory || dashboard.data.week.some((day) => day.bookings > 0 || day.lastWeek > 0)
  const isSetUp = services.length > 0 && staff.length > 0

  return (
    <div className="max-w-6xl">
      <PageHeader title={business.name} description={formatDate(today, 'long')} />
      {!isSetUp && <SetupSteps hasServices={services.length > 0} hasStaff={staff.length > 0} />}
      {isSetUp && (
        <div className="grid gap-5 xl:grid-cols-3">
          {hasBookings ? (
            <WeekPanel data={dashboard.data} today={today} currency={business.currency} />
          ) : (
            <SharePanel slug={business.slug} />
          )}
          <TodayPanel bookings={todaysBookings} timeZone={business.timeZone} now={now} />
          {hasHistory ? (
            <>
              <BusyPanel cells={dashboard.data.busiestHours} />
              <NoShowPanel weeks={dashboard.data.noShows} />
            </>
          ) : (
            hasBookings && (
              <p className="text-muted-foreground xl:col-span-3">
                Busiest hours and no-show rate appear after your first full week of bookings.
              </p>
            )
          )}
        </div>
      )}
    </div>
  )
}

function Panel({
  title,
  headline,
  note,
  className,
  children,
}: {
  title: string
  headline?: ReactNode
  note?: ReactNode
  className?: string
  children: ReactNode
}) {
  return (
    <section
      aria-label={title}
      className={cn('min-w-0 rounded-xl border bg-surface p-5 sm:p-6', className)}
    >
      <h2 className="text-sm font-medium text-muted-foreground">{title}</h2>
      {headline !== undefined && (
        <p className="mt-1 text-3xl font-bold tracking-tight">{headline}</p>
      )}
      {note && <p className="mt-1 text-sm text-muted-foreground">{note}</p>}
      <div className="mt-5">{children}</div>
    </section>
  )
}

function WeekPanel({
  data,
  today,
  currency,
}: {
  data: Dashboard
  today: string
  currency: string
}) {
  const total = data.week.reduce((sum, day) => sum + day.bookings, 0)
  const lastWeek = data.week.reduce((sum, day) => sum + day.lastWeek, 0)
  return (
    <Panel
      title="Bookings this week"
      headline={total}
      note={[
        `${lastWeek} last week.`,
        data.expectedRevenue > 0 &&
          `${formatPrice(data.expectedRevenue, currency)} expected from this week’s bookings.`,
      ]
        .filter(Boolean)
        .join(' ')}
      className="xl:col-span-2"
    >
      <WeekChart week={data.week} today={today} />
    </Panel>
  )
}

function TodayPanel({
  bookings,
  timeZone,
  now,
}: {
  bookings: Booking[]
  timeZone: string
  now: number
}) {
  const next = bookings
    .filter((booking) => booking.status === 'confirmed' && Date.parse(booking.startsAt) > now)
    .toSorted((a, b) => a.startsAt.localeCompare(b.startsAt))
  return (
    <Panel
      title="Still to come today"
      headline={next.length}
      note={next.length === 0 ? 'Nothing left on the calendar today.' : undefined}
    >
      {next.length > 0 && (
        <ol className="-mt-2 divide-y">
          {next.slice(0, 5).map((booking) => (
            <li key={booking.id} className="flex gap-4 py-2.5 text-sm">
              <span className="w-17 shrink-0 font-semibold tabular-nums">
                {formatTime(booking.startsAt, timeZone)}
              </span>
              <span className="min-w-0">
                <span className="block truncate font-medium">{booking.customer.name}</span>
                <span className="block truncate text-muted-foreground">
                  {booking.serviceName} with {booking.staffName.split(' ')[0]}
                </span>
              </span>
            </li>
          ))}
        </ol>
      )}
      <Link
        to="/app/calendar"
        className="mt-2 inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-primary underline-offset-4 hover:underline"
      >
        Open calendar <ChevronRight className="size-4" aria-hidden />
      </Link>
    </Panel>
  )
}

function BusyPanel({ cells }: { cells: Dashboard['busiestHours'] }) {
  const peak = cells.reduce((top, cell) =>
    cell.averageBookings > top.averageBookings ? cell : top,
  )
  return (
    <Panel
      title="Busiest hours"
      headline={`${formatDate(addDays(MONDAY, peak.weekday - 1), 'weekdayLong')}, ${formatHour(peak.hour)}`}
      note="Average bookings per hour over the last 8 weeks. Stronger colour is busier."
      className="xl:col-span-2"
    >
      <BusyHours cells={cells} />
    </Panel>
  )
}

function NoShowPanel({ weeks }: { weeks: Dashboard['noShows'] }) {
  const recent = noShowRate(weeks.slice(-4))
  const before = noShowRate(weeks.slice(0, -4))
  return (
    <Panel
      title="No-show rate"
      headline={formatRate(recent)}
      note={`Last 4 weeks. It was ${formatRate(before)} in the 4 weeks before.`}
    >
      <NoShowChart weeks={weeks} />
    </Panel>
  )
}

function SetupSteps({ hasServices, hasStaff }: { hasServices: boolean; hasStaff: boolean }) {
  const steps = [
    {
      done: hasServices,
      title: 'Add your services',
      body: 'What you offer, how long it takes and the price.',
      to: '/app/services',
    },
    {
      done: hasStaff,
      title: 'Add your team and their hours',
      body: 'Working alone? Add yourself.',
      to: '/app/team',
    },
  ] as const
  return (
    <section aria-labelledby="setup" className="max-w-2xl rounded-xl border bg-surface p-5 sm:p-6">
      <h2 id="setup" className="text-lg font-semibold">
        {hasServices || hasStaff ? 'One step' : 'Two steps'} until customers can book
      </h2>
      <ol className="mt-4 divide-y border-t">
        {steps.map((step, index) => (
          <li key={step.to}>
            <Link to={step.to} className="group flex items-center gap-4 py-4">
              <span
                className={cn(
                  'grid size-9 shrink-0 place-items-center rounded-full text-sm font-semibold',
                  step.done
                    ? 'bg-primary text-primary-foreground'
                    : 'bg-primary-soft text-primary-soft-foreground',
                )}
              >
                {step.done ? <Check className="size-4" aria-label="Done" /> : index + 1}
              </span>
              <span className="flex-1">
                <span className="block font-medium group-hover:underline">{step.title}</span>
                <span className="block text-sm text-muted-foreground">{step.body}</span>
              </span>
              <ChevronRight className="size-5 text-muted-foreground" aria-hidden />
            </Link>
          </li>
        ))}
      </ol>
    </section>
  )
}
