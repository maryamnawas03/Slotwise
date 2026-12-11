import type { Booking, Staff, TimeOff } from '@/api/contract'
import {
  MINUTE,
  timeToMinutes,
  toLocalDate,
  toLocalMinutes,
  weekdayOf,
  zonedToEpoch,
  addDays,
} from '@/domain/time'

export interface CalendarColumn {
  key: string
  date: string
  member: Staff
  bookings: Booking[]
  /** Working windows in minutes from midnight, with days off already removed. */
  open: { start: number; end: number }[]
  dayOff: TimeOff | undefined
}

export function buildColumn(
  key: string,
  member: Staff,
  date: string,
  bookings: Booking[],
  timeOff: TimeOff[],
  timeZone: string,
): CalendarColumn {
  const dayStart = zonedToEpoch(date, '00:00', timeZone)
  const dayEnd = zonedToEpoch(addDays(date, 1), '00:00', timeZone)
  const dayOff = timeOff.find(
    (entry) =>
      entry.staffId === member.id &&
      Date.parse(entry.startsAt) < dayEnd &&
      Date.parse(entry.endsAt) > dayStart,
  )
  const windows = member.weeklyHours.find(({ weekday }) => weekday === weekdayOf(date))?.windows
  return {
    key,
    date,
    member,
    dayOff,
    bookings: bookings
      .filter(
        (booking) =>
          booking.staffId === member.id && toLocalDate(booking.startsAt, timeZone) === date,
      )
      .toSorted((a, b) => a.startsAt.localeCompare(b.startsAt)),
    open: dayOff
      ? []
      : (windows ?? []).map(({ start, end }) => ({
          start: timeToMinutes(start),
          end: timeToMinutes(end),
        })),
  }
}

/** Whole hours that fit every shift and booking on screen, so nothing is ever hidden. */
export function visibleHours(columns: CalendarColumn[], timeZone: string) {
  const starts: number[] = []
  const ends: number[] = []
  for (const column of columns) {
    for (const window of column.open) {
      starts.push(window.start)
      ends.push(window.end)
    }
    for (const booking of column.bookings) {
      const start = toLocalMinutes(booking.startsAt, timeZone)
      starts.push(start)
      ends.push(start + (Date.parse(booking.endsAt) - Date.parse(booking.startsAt)) / MINUTE)
    }
  }
  if (starts.length === 0) return { first: 9, last: 17 }
  return {
    first: Math.floor(Math.min(...starts) / 60),
    last: Math.min(24, Math.ceil(Math.max(...ends) / 60)),
  }
}
