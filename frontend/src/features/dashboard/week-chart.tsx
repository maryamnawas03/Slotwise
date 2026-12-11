import { motion } from 'motion/react'
import type { Dashboard } from '@/api/contract'
import { formatDate } from '@/lib/format'
import { cn } from '@/lib/utils'
import { ChartTooltip } from './tooltip'

/** Each day of this week beside the same day last week. */
export function WeekChart({ week, today }: { week: Dashboard['week']; today: string }) {
  const max = Math.max(1, ...week.flatMap((day) => [day.bookings, day.lastWeek]))
  return (
    <figure>
      <ol className="flex h-52 items-stretch gap-1 sm:gap-2 xl:h-66">
        {week.map((day, index) => (
          <li key={day.date} className="flex min-w-0 flex-1 flex-col">
            <div
              // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- reveals the tooltip
              tabIndex={0}
              role="img"
              aria-label={`${formatDate(day.date, 'long')}: ${day.bookings} bookings, ${day.lastWeek} last week`}
              className="group relative flex flex-1 items-end justify-center rounded-sm border-b"
            >
              <ChartTooltip position={index / 6}>
                {day.bookings} booked, {day.lastWeek} last week
              </ChartTooltip>
              <span
                className="mr-0.5 block w-2.5 rounded-t-[4px] bg-chart-muted sm:w-4"
                style={{ height: `${(day.lastWeek / max) * 86}%` }}
              />
              <motion.span
                initial={{ height: 0 }}
                animate={{ height: `${(day.bookings / max) * 86}%` }}
                transition={{ duration: 0.6, delay: index * 0.04, ease: [0.2, 0.8, 0.2, 1] }}
                className="relative block w-4 rounded-t-[4px] bg-chart-1 sm:w-6"
              >
                <span className="absolute bottom-full left-1/2 mb-1 -translate-x-1/2 text-sm font-semibold">
                  {day.bookings}
                </span>
              </motion.span>
            </div>
            <span
              className={cn(
                'mt-2 text-center text-xs',
                day.date === today ? 'font-semibold' : 'text-muted-foreground',
              )}
            >
              {formatDate(day.date, 'weekdayShort')}
            </span>
          </li>
        ))}
      </ol>
      <figcaption className="mt-4 flex gap-5 text-xs text-muted-foreground">
        <span className="flex items-center gap-2">
          <span className="size-2.5 rounded-[3px] bg-chart-1" aria-hidden /> This week
        </span>
        <span className="flex items-center gap-2">
          <span className="size-2.5 rounded-[3px] bg-chart-muted" aria-hidden /> Last week
        </span>
      </figcaption>
    </figure>
  )
}
