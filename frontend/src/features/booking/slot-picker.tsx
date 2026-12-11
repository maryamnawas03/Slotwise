import { useQuery, type UseQueryOptions } from '@tanstack/react-query'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { useState } from 'react'
import type { Availability, Slot } from '@/api/contract'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { ErrorState } from '@/components/ui/states'
import { addDays, dateRange, toLocalDate, toLocalMinutes } from '@/domain/time'
import { cityOf, formatDate, formatDateRange, formatTime } from '@/lib/format'
import { cn } from '@/lib/utils'
import { useNow } from '@/lib/use-now'

const DAYS = 7
const MAX_WEEKS_AHEAD = 8

const partsOfDay = [
  { label: 'Morning', from: 0, to: 12 * 60 },
  { label: 'Afternoon', from: 12 * 60, to: 17 * 60 },
  { label: 'Evening', from: 17 * 60, to: 24 * 60 },
]

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- the key differs per caller
type AvailabilityOptions = UseQueryOptions<Availability, Error, Availability, any>

interface SlotPickerProps {
  timeZone: string
  availability: (range: { from: string; days: number }) => AvailabilityOptions
  selected?: string | undefined
  onSelect: (slot: Slot) => void
}

/** A week of days with how full each one is, and the free times of the chosen day. */
export function SlotPicker({ timeZone, availability, selected, onSelect }: SlotPickerProps) {
  const today = toLocalDate(useNow(), timeZone)
  const [week, setWeek] = useState(0)
  const [pickedDate, setPickedDate] = useState<string | null>(null)

  const from = addDays(today, week * DAYS)
  const query = useQuery(availability({ from, days: DAYS }))
  const days = query.data?.days
  const mostSlots = Math.max(1, ...(days ?? []).map((day) => day.slots.length))
  const firstOpen = days?.find((day) => day.slots.length > 0)
  // Keep the visitor's day while it is on screen, otherwise open the first day with space.
  const active = days?.find((day) => day.date === pickedDate) ?? firstOpen

  function goTo(nextWeek: number) {
    setWeek(nextWeek)
    setPickedDate(null)
  }

  return (
    <div>
      <div className="flex items-center justify-between">
        <p className="font-medium" aria-live="polite">
          {formatDateRange(from, addDays(from, DAYS - 1))}
        </p>
        <div className="flex">
          <Button
            variant="ghost"
            size="icon"
            aria-label="Previous week"
            disabled={week === 0}
            onClick={() => {
              goTo(week - 1)
            }}
          >
            <ChevronLeft className="size-5" aria-hidden />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            aria-label="Next week"
            disabled={week === MAX_WEEKS_AHEAD}
            onClick={() => {
              goTo(week + 1)
            }}
          >
            <ChevronRight className="size-5" aria-hidden />
          </Button>
        </div>
      </div>

      <div role="group" aria-label="Day" className="mt-2 grid grid-cols-7 gap-1 sm:gap-2">
        {dateRange(from, DAYS).map((date) => {
          const count = days?.find((day) => day.date === date)?.slots.length
          const isActive = active?.date === date
          const status = count === undefined ? 'loading' : count === 0 ? 'full' : `${count} free`
          return (
            <button
              key={date}
              type="button"
              aria-pressed={isActive}
              disabled={!count}
              onClick={() => {
                setPickedDate(date)
              }}
              className={cn(
                'flex min-w-0 flex-col items-center rounded-lg border py-2.5 transition-[background-color,border-color,color] duration-200 ease-settle',
                isActive
                  ? 'border-primary bg-primary text-primary-foreground'
                  : 'bg-surface enabled:hover:border-primary disabled:border-transparent disabled:bg-transparent',
              )}
            >
              <span
                className={cn(
                  'text-xs font-medium',
                  isActive ? 'text-primary-foreground' : 'text-muted-foreground',
                )}
              >
                {date === today ? 'Today' : formatDate(date, 'weekdayShort')}
              </span>
              <span
                className={cn('mt-0.5 text-lg font-semibold', !count && 'text-muted-foreground')}
              >
                {formatDate(date, 'dayNumber')}
                <span className="sr-only">
                  {' '}
                  {formatDate(date, 'month')}, {status}
                </span>
              </span>
              {/* How open the day is, next to the rest of the week. */}
              <span
                className={cn(
                  'mt-1.5 h-1 w-7 overflow-hidden rounded-full',
                  isActive ? 'bg-primary-foreground/25' : 'bg-sunken',
                )}
                aria-hidden
              >
                <span
                  className={cn(
                    'block h-full rounded-full transition-[width] duration-500 ease-settle',
                    isActive ? 'bg-primary-foreground' : 'bg-chart-1',
                  )}
                  style={{ width: `${((count ?? 0) / mostSlots) * 100}%` }}
                />
              </span>
            </button>
          )
        })}
      </div>

      <div className="mt-6 min-h-64">
        {query.isError ? (
          <ErrorState error={query.error} onRetry={() => void query.refetch()} />
        ) : !days ? (
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-4" role="status">
            <span className="sr-only">Loading free times</span>
            {Array.from({ length: 12 }, (_, index) => (
              <Skeleton key={index} className="h-12" />
            ))}
          </div>
        ) : active && active.slots.length > 0 ? (
          <DaySlots
            key={active.date}
            slots={active.slots}
            timeZone={timeZone}
            selected={selected}
            onSelect={onSelect}
          />
        ) : active ? (
          <NoTimes
            message={`${formatDate(active.date, 'long')} has just filled up.`}
            action={firstOpen ? `See ${formatDate(firstOpen.date, 'long')}` : 'See next week'}
            onAction={() => {
              if (firstOpen) setPickedDate(firstOpen.date)
              else goTo(week + 1)
            }}
          />
        ) : (
          <NoTimes
            message="Nothing is free this week."
            action={week < MAX_WEEKS_AHEAD ? 'See next week' : undefined}
            onAction={() => {
              goTo(week + 1)
            }}
          />
        )}
      </div>

      <p className="mt-4 text-sm text-muted-foreground">Times are in {cityOf(timeZone)} time.</p>
    </div>
  )
}

function DaySlots({
  slots,
  timeZone,
  selected,
  onSelect,
}: Pick<SlotPickerProps, 'timeZone' | 'selected' | 'onSelect'> & { slots: Slot[] }) {
  return (
    <div className="space-y-5">
      {partsOfDay.map((part) => {
        const inPart = slots.filter((slot) => {
          const minutes = toLocalMinutes(slot.startsAt, timeZone)
          return minutes >= part.from && minutes < part.to
        })
        if (inPart.length === 0) return null
        return (
          <section key={part.label} aria-label={part.label}>
            <h3 className="text-sm font-medium text-muted-foreground">{part.label}</h3>
            <ul className="mt-2 grid grid-cols-3 gap-2 sm:grid-cols-4">
              {/* A slot booked by someone else flashes apricot and leaves. */}
              <AnimatePresence initial={false} mode="popLayout">
                {inPart.map((slot) => (
                  <motion.li
                    key={slot.startsAt}
                    initial={{ opacity: 0, scale: 0.9 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{
                      opacity: [1, 1, 0],
                      scale: [1, 1.04, 0.9],
                      backgroundColor: 'var(--accent)',
                    }}
                    transition={{ duration: 0.45 }}
                    className="rounded-md"
                  >
                    <button
                      type="button"
                      aria-pressed={selected === slot.startsAt}
                      onClick={() => {
                        onSelect(slot)
                      }}
                      className="h-12 w-full rounded-md border bg-surface text-sm font-semibold tabular-nums transition-colors hover:border-primary hover:bg-primary-soft hover:text-primary-soft-foreground aria-pressed:border-primary aria-pressed:bg-primary aria-pressed:text-primary-foreground"
                    >
                      {formatTime(slot.startsAt, timeZone)}
                    </button>
                  </motion.li>
                ))}
              </AnimatePresence>
            </ul>
          </section>
        )
      })}
    </div>
  )
}

function NoTimes({
  message,
  action,
  onAction,
}: {
  message: string
  action: string | undefined
  onAction: () => void
}) {
  return (
    <div className="grid justify-items-center gap-4 py-14 text-center" role="status">
      <p className="text-muted-foreground">{message}</p>
      {action && (
        <Button variant="outline" onClick={onAction}>
          {action}
        </Button>
      )}
    </div>
  )
}
