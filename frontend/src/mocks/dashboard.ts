import type { Booking, Dashboard } from '@/api/contract'
import {
  addDays,
  dateRange,
  startOfWeek,
  toLocalDate,
  toLocalMinutes,
  weekdayOf,
} from '@/domain/time'

const TREND_WEEKS = 8

/** The aggregation the real backend will do in SQL. */
export function buildDashboard(bookings: Booking[], timeZone: string, now: number): Dashboard {
  const thisWeek = startOfWeek(toLocalDate(now, timeZone))
  const kept = bookings
    .filter(({ status }) => status !== 'cancelled')
    .map((booking) => ({
      ...booking,
      date: toLocalDate(booking.startsAt, timeZone),
      hour: Math.floor(toLocalMinutes(booking.startsAt, timeZone) / 60),
    }))

  const perDay = Map.groupBy(kept, ({ date }) => date)
  const countOn = (date: string) => perDay.get(date)?.length ?? 0

  const historyStart = addDays(thisWeek, -7 * TREND_WEEKS)
  const history = kept.filter(({ date }) => date >= historyStart && date < thisWeek)
  const perHour = Map.groupBy(history, ({ date, hour }) => `${weekdayOf(date)}-${hour}`)

  return {
    week: dateRange(thisWeek, 7).map((date) => ({
      date,
      bookings: countOn(date),
      lastWeek: countOn(addDays(date, -7)),
    })),
    expectedRevenue: kept
      .filter(({ date, status }) => status !== 'no_show' && startOfWeek(date) === thisWeek)
      .reduce((total, { price }) => total + price, 0),
    busiestHours: [...perHour].map(([key, items]) => {
      const [weekday = 0, hour = 0] = key.split('-').map(Number)
      return { weekday, hour, averageBookings: items.length / TREND_WEEKS }
    }),
    noShows: Array.from({ length: TREND_WEEKS }, (_, index) => {
      const weekStart = addDays(historyStart, index * 7)
      const week = history.filter(({ date }) => startOfWeek(date) === weekStart)
      const missed = week.filter(({ status }) => status === 'no_show').length
      const attended = week.filter(({ status }) => status === 'completed').length
      return { weekStart, missed, finished: missed + attended }
    }),
  }
}
