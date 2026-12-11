import { TZDate } from '@date-fns/tz'

/**
 * Two kinds of time are used throughout the app:
 *  - an instant: an ISO string in UTC, e.g. `2026-12-15T04:30:00.000Z`
 *  - a wall-clock value in the business's zone: `LocalDate` (`2026-12-15`) and `LocalTime` (`10:00`)
 * Only this module converts between them.
 */
export type LocalDate = string
export type LocalTime = string
/** ISO weekday: 1 = Monday … 7 = Sunday. */
export type Weekday = 1 | 2 | 3 | 4 | 5 | 6 | 7

export const MINUTE = 60_000
export const DAY = 24 * 60 * MINUTE

const pad = (value: number) => String(value).padStart(2, '0')

function parseDate(date: LocalDate) {
  const [year = 0, month = 1, day = 1] = date.split('-').map(Number)
  return { year, month, day }
}

export function timeToMinutes(time: LocalTime): number {
  const [hours = 0, minutes = 0] = time.split(':').map(Number)
  return hours * 60 + minutes
}

export function minutesToTime(minutes: number): LocalTime {
  return `${pad(Math.floor(minutes / 60))}:${pad(minutes % 60)}`
}

/**
 * Wall clock in `timeZone` to epoch milliseconds. A time skipped by a daylight-saving
 * change moves forward by the size of the gap; a repeated time uses its first occurrence.
 */
export function zonedToEpoch(date: LocalDate, time: LocalTime, timeZone: string): number {
  const { year, month, day } = parseDate(date)
  const minutes = timeToMinutes(time)
  return new TZDate(
    year,
    month - 1,
    day,
    Math.floor(minutes / 60),
    minutes % 60,
    timeZone,
  ).getTime()
}

export function toLocalDate(instant: string | number, timeZone: string): LocalDate {
  const zoned = new TZDate(new Date(instant).getTime(), timeZone)
  return `${zoned.getFullYear()}-${pad(zoned.getMonth() + 1)}-${pad(zoned.getDate())}`
}

/** Minutes since local midnight on the wall clock. */
export function toLocalMinutes(instant: string | number, timeZone: string): number {
  const zoned = new TZDate(new Date(instant).getTime(), timeZone)
  return zoned.getHours() * 60 + zoned.getMinutes()
}

export function addDays(date: LocalDate, days: number): LocalDate {
  const { year, month, day } = parseDate(date)
  return new Date(Date.UTC(year, month - 1, day + days)).toISOString().slice(0, 10)
}

export function daysBetween(from: LocalDate, to: LocalDate): number {
  return Math.round((Date.parse(to) - Date.parse(from)) / DAY)
}

export function dateRange(from: LocalDate, length: number): LocalDate[] {
  return Array.from({ length }, (_, index) => addDays(from, index))
}

export function weekdayOf(date: LocalDate): Weekday {
  const { year, month, day } = parseDate(date)
  return (new Date(Date.UTC(year, month - 1, day)).getUTCDay() || 7) as Weekday
}

export function startOfWeek(date: LocalDate): LocalDate {
  return addDays(date, 1 - weekdayOf(date))
}
