import { toLocalDate, type LocalDate } from '@/domain/time'

/** The interface is in English, so only the English regional formats are followed. */
const locale =
  typeof navigator !== 'undefined' && navigator.language.startsWith('en')
    ? navigator.language
    : 'en-GB'

const cache = new Map<string, Intl.DateTimeFormat>()
function dateFormat(options: Intl.DateTimeFormatOptions) {
  const key = JSON.stringify(options)
  let format = cache.get(key)
  if (!format) {
    format = new Intl.DateTimeFormat(locale, options)
    cache.set(key, format)
  }
  return format
}

const styles = {
  weekdayShort: { weekday: 'short' },
  weekdayLong: { weekday: 'long' },
  dayNumber: { day: 'numeric' },
  month: { month: 'long' },
  dayMonth: { day: 'numeric', month: 'short' },
  short: { weekday: 'short', day: 'numeric', month: 'short' },
  long: { weekday: 'long', day: 'numeric', month: 'long' },
  monthYear: { month: 'long', year: 'numeric' },
} satisfies Record<string, Intl.DateTimeFormatOptions>

/** Formats a calendar date. It has no time zone, so it is read as UTC on purpose. */
export function formatDate(date: LocalDate, style: keyof typeof styles): string {
  return dateFormat({ ...styles[style], timeZone: 'UTC' }).format(new Date(`${date}T00:00:00Z`))
}

export function formatDateRange(from: LocalDate, to: LocalDate): string {
  return dateFormat({ day: 'numeric', month: 'short', timeZone: 'UTC' }).formatRange(
    new Date(`${from}T00:00:00Z`),
    new Date(`${to}T00:00:00Z`),
  )
}

export function formatTime(instant: string, timeZone: string): string {
  return dateFormat({ hour: 'numeric', minute: '2-digit', timeZone }).format(new Date(instant))
}

export function formatDay(
  instant: string,
  timeZone: string,
  style: keyof typeof styles = 'long',
): string {
  return formatDate(toLocalDate(instant, timeZone), style)
}

/** `16` to `4 pm` or `16:00`, following the visitor's region. */
export function formatHour(hour: number): string {
  const label = dateFormat({ hour: 'numeric', timeZone: 'UTC' }).format(
    new Date(Date.UTC(2026, 0, 1, hour)),
  )
  // A bare "16" is hard to read as a time.
  return /^\d+$/.test(label) ? `${label}:00` : label
}

export function formatDuration(minutes: number): string {
  const hours = Math.floor(minutes / 60)
  const rest = minutes % 60
  return [hours > 0 && `${hours} hr`, rest > 0 && `${rest} min`].filter(Boolean).join(' ')
}

export function formatPrice(amount: number, currency: string): string {
  if (amount === 0) return 'Free'
  return new Intl.NumberFormat(locale, {
    style: 'currency',
    currency,
    minimumFractionDigits: Number.isInteger(amount) ? 0 : 2,
  }).format(amount)
}

/** `Asia/Colombo` to `Colombo`. */
export const cityOf = (timeZone: string) =>
  (timeZone.split('/').at(-1) ?? timeZone).replaceAll('_', ' ')

export const deviceTimeZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone

export function timeZoneOptions(current: string): string[] {
  const zones = Intl.supportedValuesOf('timeZone')
  return zones.includes(current) ? zones : [current, ...zones]
}
