import type { Dashboard } from '@/api/contract'
import { addDays } from '@/domain/time'
import { formatDate, formatHour } from '@/lib/format'
import { ChartTooltip } from './tooltip'

const MONDAY = '2026-01-05'

/** One hue that gets stronger with the number of bookings, in both themes. */
export function BusyHours({ cells }: { cells: Dashboard['busiestHours'] }) {
  const hours = cells.map(({ hour }) => hour)
  const first = Math.min(...hours)
  const columns = Array.from({ length: Math.max(...hours) - first + 1 }, (_, i) => first + i)
  const max = Math.max(...cells.map(({ averageBookings }) => averageBookings))
  const valueAt = (weekday: number, hour: number) =>
    cells.find((cell) => cell.weekday === weekday && cell.hour === hour)?.averageBookings ?? 0

  return (
    <table className="w-full table-fixed border-separate border-spacing-0.5">
      <caption className="sr-only">Average bookings per hour over the last 8 weeks</caption>
      <thead>
        <tr>
          <td className="w-10" />
          {columns.map((hour, index) => (
            <th
              key={hour}
              scope="col"
              className="h-6 text-left text-xs font-normal whitespace-nowrap text-muted-foreground"
            >
              <span className={index % 3 === 0 ? undefined : 'sr-only'}>{formatHour(hour)}</span>
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {[1, 2, 3, 4, 5, 6, 7].map((weekday) => {
          const day = formatDate(addDays(MONDAY, weekday - 1), 'weekdayShort')
          return (
            <tr key={weekday}>
              <th scope="row" className="text-left text-xs font-normal text-muted-foreground">
                {day}
              </th>
              {columns.map((hour, index) => {
                const value = valueAt(weekday, hour)
                return (
                  <td
                    key={hour}
                    className="group relative h-7 rounded-[4px] outline-offset-1 hover:outline-2 hover:outline-foreground"
                    style={{
                      background: `color-mix(in oklab, var(--primary) ${Math.round((value / max) * 100)}%, var(--surface-sunken))`,
                    }}
                  >
                    <span className="sr-only">{value.toFixed(1)}</span>
                    <ChartTooltip position={index / columns.length}>
                      {day} {formatHour(hour)}: {value.toFixed(1)} on average
                    </ChartTooltip>
                  </td>
                )
              })}
            </tr>
          )
        })}
      </tbody>
    </table>
  )
}
