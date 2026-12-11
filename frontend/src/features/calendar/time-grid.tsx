import { Check, UserX } from 'lucide-react'
import type { Booking } from '@/api/contract'
import { MINUTE, toLocalDate, toLocalMinutes } from '@/domain/time'
import { formatHour, formatTime } from '@/lib/format'
import { cn } from '@/lib/utils'
import { visibleHours, type CalendarColumn } from './layout'

const HOUR_HEIGHT = 76

/** Assigned by position in the team, the same order as everywhere else in the app. */
const tones = [
  '[--tone:var(--chart-1)]',
  '[--tone:var(--chart-2)]',
  '[--tone:var(--chart-3)]',
  '[--tone:var(--chart-4)]',
]

interface TimeGridProps {
  columns: CalendarColumn[]
  heading: (column: CalendarColumn) => React.ReactNode
  toneOf: (staffId: string) => number
  timeZone: string
  now: number
  onOpen: (booking: Booking) => void
}

export function TimeGrid({ columns, heading, toneOf, timeZone, now, onOpen }: TimeGridProps) {
  const { first, last } = visibleHours(columns, timeZone)
  const hours = Array.from({ length: last - first }, (_, index) => first + index)
  const offset = (minutes: number) => ((minutes - first * 60) / 60) * HOUR_HEIGHT
  const height = hours.length * HOUR_HEIGHT
  const today = toLocalDate(now, timeZone)
  const nowMinutes = toLocalMinutes(now, timeZone)
  const showNow = nowMinutes >= first * 60 && nowMinutes <= last * 60

  return (
    // Focusable so the wide week view can also be scrolled with the arrow keys.
    <div
      role="region"
      aria-label="Calendar"
      // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex
      tabIndex={0}
      className="overflow-x-auto rounded-xl border bg-surface"
    >
      <div
        className="grid"
        style={{
          gridTemplateColumns: `3.75rem repeat(${columns.length}, minmax(${columns.length > 1 ? '8.5rem' : '0px'}, 1fr))`,
        }}
      >
        <div className="sticky left-0 z-20 border-b bg-surface" />
        {columns.map((column) => (
          <div key={column.key} className="border-b border-l px-3 py-3">
            {heading(column)}
          </div>
        ))}

        <div className="sticky left-0 z-20 bg-surface" style={{ height }} aria-hidden>
          {hours.map((hour, index) => (
            <span
              key={hour}
              className="absolute right-2 text-xs text-muted-foreground tabular-nums"
              style={{ top: index * HOUR_HEIGHT + 4 }}
            >
              {formatHour(hour)}
            </span>
          ))}
        </div>

        {columns.map((column) => (
          <div key={column.key} className="relative border-l closed-hours" style={{ height }}>
            {column.open.map((window) => (
              <div
                key={window.start}
                className="absolute inset-x-0 bg-surface"
                style={{
                  top: offset(window.start),
                  height: offset(window.end) - offset(window.start),
                }}
              />
            ))}
            {hours.slice(1).map((hour, index) => (
              <div
                key={hour}
                className="absolute inset-x-0 border-t"
                style={{ top: (index + 1) * HOUR_HEIGHT }}
              />
            ))}
            {column.dayOff && (
              <p className="absolute inset-x-2 top-3 rounded-sm border bg-surface px-2 py-1.5 text-center text-sm text-muted-foreground">
                {column.dayOff.reason || 'Day off'}
              </p>
            )}
            {/* Drawn before the bookings so it never strikes through a name. */}
            {column.date === today && showNow && (
              <div
                className="pointer-events-none absolute inset-x-0 h-0.5 bg-accent"
                style={{ top: offset(nowMinutes) - 1 }}
                aria-hidden
              >
                <span className="absolute -top-[3px] -left-1 size-2 rounded-full bg-accent" />
              </div>
            )}
            <ul>
              {column.bookings.map((booking) => {
                const top = offset(toLocalMinutes(booking.startsAt, timeZone))
                const minutes = (Date.parse(booking.endsAt) - Date.parse(booking.startsAt)) / MINUTE
                return (
                  <li
                    key={booking.id}
                    className="absolute inset-x-1"
                    style={{ top: top + 1, height: (minutes / 60) * HOUR_HEIGHT - 3 }}
                  >
                    <BookingBlock
                      booking={booking}
                      compact={minutes < 45}
                      tone={tones[toneOf(booking.staffId) % tones.length]}
                      timeZone={timeZone}
                      onOpen={onOpen}
                    />
                  </li>
                )
              })}
            </ul>
          </div>
        ))}
      </div>
    </div>
  )
}

function BookingBlock({
  booking,
  compact,
  tone,
  timeZone,
  onOpen,
}: {
  booking: Booking
  compact: boolean
  tone: string | undefined
  timeZone: string
  onOpen: (booking: Booking) => void
}) {
  const time = formatTime(booking.startsAt, timeZone)
  const missed = booking.status === 'no_show'
  const done = booking.status === 'completed'
  const StatusIcon = missed ? UserX : done ? Check : null
  return (
    <button
      type="button"
      onClick={() => {
        onOpen(booking)
      }}
      className={cn(
        'flex h-full w-full gap-1.5 overflow-hidden rounded-sm border-l-3 booking-tone px-2 text-left text-xs leading-tight transition-colors',
        compact ? 'items-center' : 'items-start py-1.5',
        tone,
        missed && 'border-dashed',
      )}
    >
      <span className={cn('min-w-0 flex-1', compact && 'truncate')}>
        <span
          className={cn('font-semibold', !compact && 'block truncate', missed && 'line-through')}
        >
          {booking.customer.name}
        </span>{' '}
        <span className={cn('text-muted-foreground', !compact && 'block truncate')}>
          {time}, {booking.serviceName}
        </span>
      </span>
      {StatusIcon && (
        <>
          <StatusIcon className="mt-px size-3.5 shrink-0" aria-hidden />
          <span className="sr-only">{missed ? 'No-show' : 'Attended'}</span>
        </>
      )}
    </button>
  )
}
