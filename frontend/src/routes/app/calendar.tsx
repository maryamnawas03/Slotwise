import { useQuery } from '@tanstack/react-query'
import { createFileRoute, Link } from '@tanstack/react-router'
import { CalendarDays, ChevronLeft, ChevronRight } from 'lucide-react'
import { useState } from 'react'
import { z } from 'zod'
import type { Booking } from '@/api/contract'
import { queries } from '@/api/queries'
import { Avatar } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import { NativeSelect } from '@/components/ui/native-select'
import { Segmented } from '@/components/ui/segmented'
import { Skeleton } from '@/components/ui/skeleton'
import { EmptyState, ErrorState } from '@/components/ui/states'
import { addDays, dateRange, startOfWeek, toLocalDate } from '@/domain/time'
import { BookingSheet } from '@/features/calendar/booking-sheet'
import { buildColumn } from '@/features/calendar/layout'
import { TimeGrid } from '@/features/calendar/time-grid'
import { formatDate, formatDateRange } from '@/lib/format'
import { useNow } from '@/lib/use-now'
import { cn } from '@/lib/utils'

export const Route = createFileRoute('/app/calendar')({
  validateSearch: z.object({
    view: z.enum(['day', 'week']).optional().catch(undefined),
    date: z.iso.date().optional().catch(undefined),
    staff: z.string().optional().catch(undefined),
  }),
  head: () => ({ meta: [{ title: 'Calendar' }] }),
  component: CalendarPage,
})

function CalendarPage() {
  const { user } = Route.useRouteContext()
  const search = Route.useSearch()
  const navigate = Route.useNavigate()
  const now = useNow()
  const business = useQuery(queries.business()).data
  const staffQuery = useQuery(queries.staff())
  const timeOff = useQuery(queries.timeOff()).data ?? []
  const [openId, setOpenId] = useState<string | null>(null)
  const [sheetOpen, setSheetOpen] = useState(false)

  const isOwner = user.role === 'owner'
  const view = search.view ?? 'day'
  const timeZone = business?.timeZone ?? 'UTC'
  const today = toLocalDate(now, timeZone)
  const date = search.date ?? today
  const from = view === 'week' ? startOfWeek(date) : date
  const length = view === 'week' ? 7 : 1

  const bookingsQuery = useQuery({
    ...queries.bookings({ from, days: length }),
    enabled: business !== undefined,
  })
  const bookings = bookingsQuery.data ?? []

  const team = staffQuery.data ?? []
  const visibleTeam = isOwner ? team : team.filter(({ id }) => id === user.staffId)
  // A week has room for one person, a day shows the whole team side by side.
  const focused = visibleTeam.find(({ id }) => id === search.staff) ?? visibleTeam[0]
  const columns =
    view === 'day'
      ? visibleTeam.map((member) =>
          buildColumn(member.id, member, date, bookings, timeOff, timeZone),
        )
      : focused
        ? dateRange(from, 7).map((day) =>
            buildColumn(day, focused, day, bookings, timeOff, timeZone),
          )
        : []

  const go = (next: Partial<typeof search>) =>
    void navigate({ search: { ...search, ...next }, replace: true })
  const toneOf = (staffId: string) => team.findIndex(({ id }) => id === staffId)

  // Kept while the sheet slides out, and refreshed if the booking changes meanwhile.
  const opened: Booking | undefined = bookings.find(({ id }) => id === openId)
  const error = staffQuery.error ?? bookingsQuery.error

  return (
    <div>
      <header className="mb-5 flex flex-wrap items-center gap-x-4 gap-y-3">
        <h1 className="mr-auto text-2xl font-bold sm:text-3xl" aria-live="polite">
          <span className="sr-only">Calendar, </span>
          {view === 'week' ? formatDateRange(from, addDays(from, 6)) : formatDate(date, 'long')}
        </h1>
        {view === 'week' && isOwner && visibleTeam.length > 1 && (
          <NativeSelect
            aria-label="Whose week"
            className="w-52"
            value={focused?.id}
            onChange={(event) => {
              go({ staff: event.target.value })
            }}
          >
            {visibleTeam.map((member) => (
              <option key={member.id} value={member.id}>
                {member.name}
              </option>
            ))}
          </NativeSelect>
        )}
        <div className="flex items-center">
          <Button
            variant="ghost"
            size="icon"
            aria-label={view === 'week' ? 'Previous week' : 'Previous day'}
            onClick={() => {
              go({ date: addDays(date, -length) })
            }}
          >
            <ChevronLeft className="size-5" aria-hidden />
          </Button>
          <Button
            variant="outline"
            disabled={today >= from && today <= addDays(from, length - 1)}
            onClick={() => {
              go({ date: undefined })
            }}
          >
            Today
          </Button>
          <Button
            variant="ghost"
            size="icon"
            aria-label={view === 'week' ? 'Next week' : 'Next day'}
            onClick={() => {
              go({ date: addDays(date, length) })
            }}
          >
            <ChevronRight className="size-5" aria-hidden />
          </Button>
        </div>
        <Segmented
          label="View"
          value={view}
          onChange={(next) => {
            go({ view: next })
          }}
          options={[
            { value: 'day', label: 'Day' },
            { value: 'week', label: 'Week' },
          ]}
        />
      </header>

      {error ? (
        <ErrorState
          error={error}
          onRetry={() => {
            void staffQuery.refetch()
            void bookingsQuery.refetch()
          }}
        />
      ) : !business || !staffQuery.data || !bookingsQuery.data ? (
        <div role="status">
          <span className="sr-only">Loading calendar</span>
          <Skeleton className="h-[40rem] rounded-xl" />
        </div>
      ) : columns.length === 0 ? (
        <EmptyState
          icon={CalendarDays}
          title="Your calendar starts with your team"
          description="Add a service and at least one person. Their bookings appear here."
          action={
            <Button asChild>
              <Link to="/app/team">Set up your team</Link>
            </Button>
          }
          className="rounded-xl border bg-surface"
        />
      ) : (
        // Keep the old day visible but quiet while the next one loads.
        <div className={cn('transition-opacity', bookingsQuery.isPlaceholderData && 'opacity-50')}>
          <TimeGrid
            columns={columns}
            timeZone={timeZone}
            now={now}
            toneOf={toneOf}
            onOpen={(booking) => {
              setOpenId(booking.id)
              setSheetOpen(true)
            }}
            heading={(column) =>
              view === 'day' ? (
                <span className="flex items-center gap-2.5">
                  <Avatar
                    name={column.member.name}
                    tone={toneOf(column.member.id)}
                    className="size-8 text-xs"
                  />
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-semibold">
                      {column.member.name}
                    </span>
                    <BookingCount count={column.bookings.length} />
                  </span>
                </span>
              ) : (
                <span className="block">
                  <span
                    className={cn(
                      'block text-sm font-semibold',
                      column.date === today && 'text-accent-strong',
                    )}
                  >
                    {formatDate(column.date, 'weekdayShort')} {formatDate(column.date, 'dayNumber')}
                  </span>
                  <BookingCount count={column.bookings.length} />
                </span>
              )
            }
          />
        </div>
      )}

      {opened && business && (
        <BookingSheet
          key={opened.id}
          booking={opened}
          business={business}
          now={now}
          open={sheetOpen}
          onClose={() => {
            setSheetOpen(false)
          }}
        />
      )}
    </div>
  )
}

function BookingCount({ count }: { count: number }) {
  return (
    <span className="block text-xs text-muted-foreground">
      {count === 0 ? 'No bookings' : count === 1 ? '1 booking' : `${count} bookings`}
    </span>
  )
}
