import {
  addDays,
  dateRange,
  daysBetween,
  minutesToTime,
  startOfWeek,
  toLocalDate,
  toLocalMinutes,
  weekdayOf,
  zonedToEpoch,
} from './time'

const iso = (epoch: number) => new Date(epoch).toISOString()

describe('zonedToEpoch', () => {
  it('converts wall-clock time using the given zone, not the device zone', () => {
    expect(iso(zonedToEpoch('2026-12-15', '10:00', 'Asia/Colombo'))).toBe(
      '2026-12-15T04:30:00.000Z',
    )
    expect(iso(zonedToEpoch('2026-12-15', '10:00', 'Europe/London'))).toBe(
      '2026-12-15T10:00:00.000Z',
    )
  })

  it('follows daylight saving within one zone', () => {
    expect(iso(zonedToEpoch('2026-07-15', '10:00', 'Europe/London'))).toBe(
      '2026-07-15T09:00:00.000Z',
    )
  })

  it('moves a skipped time forward by the gap', () => {
    // Clocks in New York jump from 02:00 to 03:00 on 8 March 2026.
    expect(iso(zonedToEpoch('2026-03-08', '02:30', 'America/New_York'))).toBe(
      '2026-03-08T07:30:00.000Z',
    )
  })

  it('uses the first occurrence of a repeated time', () => {
    expect(iso(zonedToEpoch('2026-11-01', '01:30', 'America/New_York'))).toBe(
      '2026-11-01T05:30:00.000Z',
    )
  })
})

describe('local date helpers', () => {
  it('reads the calendar day and minutes in the business zone', () => {
    expect(toLocalDate('2026-12-14T20:00:00Z', 'Asia/Colombo')).toBe('2026-12-15')
    expect(toLocalDate('2026-12-14T20:00:00Z', 'America/New_York')).toBe('2026-12-14')
    expect(toLocalMinutes('2026-12-14T20:00:00Z', 'Asia/Colombo')).toBe(90)
  })

  it('does calendar arithmetic across month, year and leap boundaries', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01')
    expect(addDays('2028-03-01', -1)).toBe('2028-02-29')
    expect(daysBetween('2026-12-28', '2027-01-04')).toBe(7)
    expect(dateRange('2026-12-30', 3)).toEqual(['2026-12-30', '2026-12-31', '2027-01-01'])
  })

  it('uses ISO weekdays with Monday first', () => {
    expect(weekdayOf('2026-12-14')).toBe(1)
    expect(weekdayOf('2026-12-20')).toBe(7)
    expect(startOfWeek('2026-12-20')).toBe('2026-12-14')
    expect(startOfWeek('2026-12-14')).toBe('2026-12-14')
  })

  it('formats minutes as a time', () => {
    expect(minutesToTime(545)).toBe('09:05')
  })
})
