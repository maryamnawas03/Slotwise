import type { Booking, BookingStatus } from '@/api/contract'
import { buildDashboard } from './dashboard'

// Wednesday 16 December 2026, midday in Colombo.
const now = Date.parse('2026-12-16T06:30:00Z')

const booking = (startsAt: string, status: BookingStatus = 'confirmed'): Booking => ({
  id: startsAt + status,
  businessId: 'b',
  staffId: 's',
  staffName: 'S',
  serviceId: 'v',
  serviceName: 'V',
  durationMin: 60,
  price: 100,
  startsAt,
  endsAt: startsAt,
  status,
  customer: { name: 'C', email: '', phone: '' },
})

describe('buildDashboard', () => {
  const dashboard = buildDashboard(
    [
      booking('2026-12-14T04:30:00Z', 'completed'),
      booking('2026-12-18T04:30:00Z'),
      booking('2026-12-18T05:30:00Z', 'cancelled'),
      booking('2026-12-15T05:30:00Z', 'no_show'),
      // 00:30 on Monday in Colombo, still Sunday in UTC.
      booking('2026-12-13T19:00:00Z', 'completed'),
      booking('2026-12-07T04:30:00Z', 'completed'),
      booking('2026-12-08T04:30:00Z', 'no_show'),
    ],
    'Asia/Colombo',
    now,
  )

  it('counts this week from Monday in the business zone, without cancellations', () => {
    expect(dashboard.week[0]).toEqual({ date: '2026-12-14', bookings: 2, lastWeek: 1 })
    expect(dashboard.week.reduce((sum, day) => sum + day.bookings, 0)).toBe(4)
  })

  it('leaves no-shows out of expected revenue', () => {
    expect(dashboard.expectedRevenue).toBe(300)
  })

  it('reports missed against finished appointments per week', () => {
    expect(dashboard.noShows).toHaveLength(8)
    expect(dashboard.noShows.at(-1)).toEqual({ weekStart: '2026-12-07', finished: 2, missed: 1 })
  })

  it('averages busy hours over past weeks only', () => {
    expect(dashboard.busiestHours).toContainEqual({ weekday: 1, hour: 10, averageBookings: 1 / 8 })
    expect(dashboard.busiestHours).toHaveLength(2)
  })
})
