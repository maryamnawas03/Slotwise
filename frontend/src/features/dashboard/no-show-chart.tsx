import type { Dashboard } from '@/api/contract'
import { formatDate } from '@/lib/format'
import { ChartTooltip } from './tooltip'

export const noShowRate = (weeks: Dashboard['noShows']) => {
  const finished = weeks.reduce((sum, week) => sum + week.finished, 0)
  return finished === 0 ? 0 : weeks.reduce((sum, week) => sum + week.missed, 0) / finished
}

export const formatRate = (rate: number) =>
  `${(rate * 100).toLocaleString('en', { maximumFractionDigits: 1 })}%`

/** Weekly no-show rate. Points sit in HTML so they stay round at any width. */
export function NoShowChart({ weeks }: { weeks: Dashboard['noShows'] }) {
  const rates = weeks.map((week) => noShowRate([week]))
  // A fixed floor keeps small changes from looking dramatic.
  const max = Math.max(0.2, ...rates)
  const x = (index: number) => ((index + 0.5) / weeks.length) * 100
  const y = (rate: number) => 100 - (rate / max) * 100

  return (
    <div className="pl-9">
      <div className="relative h-36">
        {[max, max / 2, 0].map((tick) => (
          <div
            key={tick}
            className="absolute inset-x-0 border-t"
            style={{ top: `${y(tick)}%` }}
            aria-hidden
          >
            <span className="absolute -top-2 -left-9 text-xs text-muted-foreground tabular-nums">
              {Math.round(tick * 100)}%
            </span>
          </div>
        ))}
        <svg
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          className="absolute inset-0 size-full overflow-visible"
          aria-hidden
        >
          <polyline
            points={rates.map((rate, index) => `${x(index)},${y(rate)}`).join(' ')}
            fill="none"
            className="stroke-chart-1"
            strokeWidth={2}
            strokeLinejoin="round"
            strokeLinecap="round"
            vectorEffect="non-scaling-stroke"
          />
        </svg>
        <ul className="absolute inset-0 flex">
          {weeks.map((week, index) => {
            const rate = rates[index] ?? 0
            return (
              <li key={week.weekStart} className="flex-1">
                <div
                  // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- reveals the tooltip
                  tabIndex={0}
                  role="img"
                  aria-label={`Week of ${formatDate(week.weekStart, 'dayMonth')}: ${formatRate(rate)}, ${week.missed} of ${week.finished} missed`}
                  className="group relative h-full rounded-sm before:absolute before:inset-y-0 before:left-1/2 before:w-px hover:before:bg-border"
                >
                  <span
                    className="absolute left-1/2 -translate-x-1/2 -translate-y-1/2"
                    style={{ top: `${y(rate)}%` }}
                  >
                    <span className="block size-2.5 rounded-full bg-chart-1 ring-2 ring-surface" />
                    <ChartTooltip position={index / (weeks.length - 1)}>
                      {formatRate(rate)}, {week.missed} of {week.finished} missed
                    </ChartTooltip>
                  </span>
                </div>
              </li>
            )
          })}
        </ul>
      </div>
      <div className="mt-3 flex justify-between text-xs text-muted-foreground" aria-hidden>
        <span>{formatDate(weeks[0]?.weekStart ?? '', 'dayMonth')}</span>
        <span>{formatDate(weeks.at(-1)?.weekStart ?? '', 'dayMonth')}</span>
      </div>
    </div>
  )
}
