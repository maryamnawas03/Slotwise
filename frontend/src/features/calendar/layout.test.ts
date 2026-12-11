import type { Booking, Staff, TimeOff } from '@/api/contract'
import { buildColumn, visibleHours } from './layout'

const timeZone = 'Asia/Colombo'
const member: Staff = {
  id: 's1',
  name: 'Nimal',
  title: '',
  serviceIds: [],
  weeklyHours: [{ weekday: 2, windows: [{ start: '09:30', end: '17:00' }] }],
}
const booking = (startsAt: string, endsAt: string, staffId = 's1') =>
  ({ id: startsAt, staffId, startsAt, endsAt }) as Booking

// 15 December 2026 is a Tuesday.
const build = (bookings: Booking[], timeOff: TimeOff[] = [], date = '2026-12-15') =>
  buildColumn('k', member, date, bookings, timeOff, timeZone)

describe('buildColumn', () => {
  it('keeps only this person’s bookings on this local day, in order', () => {
    const column = build([
      booking('2026-12-15T10:00:00Z', '2026-12-15T11:00:00Z'),
      booking('2026-12-14T19:00:00Z', '2026-12-14T20:00:00Z'),
      booking('2026-12-15T19:00:00Z', '2026-12-15T20:00:00Z'),
      booking('2026-12-15T10:00:00Z', '2026-12-15T11:00:00Z', 'other'),
    ])
    expect(column.bookings.map(({ startsAt }) => startsAt)).toEqual([
      '2026-12-14T19:00:00Z',
      '2026-12-15T10:00:00Z',
    ])
  })

  it('closes the whole day on a day off', () => {
    const off: TimeOff = {
      id: 'o',
      staffId: 's1',
      startsAt: '2026-12-14T18:30:00.000Z',
      endsAt: '2026-12-15T18:30:00.000Z',
      reason: 'Leave',
    }
    expect(build([], [off]).open).toEqual([])
    expect(build([], [off], '2026-12-16').dayOff).toBeUndefined()
  })
})

describe('visibleHours', () => {
  it('rounds out to whole hours', () => {
    expect(visibleHours([build([])], timeZone)).toEqual({ first: 9, last: 17 })
  })

  it('grows for a booking outside working hours', () => {
    const late = booking('2026-12-15T12:00:00Z', '2026-12-15T13:00:00Z')
    expect(visibleHours([build([late])], timeZone).last).toBe(19)
  })

  it('has a sensible default when nobody works', () => {
    expect(visibleHours([build([], [], '2026-12-16')], timeZone)).toEqual({ first: 9, last: 17 })
  })
})
