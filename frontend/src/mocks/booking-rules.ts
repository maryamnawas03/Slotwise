import type { Availability, Business } from '@/api/contract'
import { calculateSlots, mergeStaffSlots, overlaps, type Interval } from '@/domain/slots'
import { dateRange, MINUTE, toLocalDate, weekdayOf } from '@/domain/time'
import type { Database, StoredBooking, StoredStaff } from './db'
import { ProblemError } from './http'

const MAX_DAYS = 14

interface Request {
  business: Business
  staff: StoredStaff[]
  durationMin: number
  now: number
  /** The booking being moved must not block itself. */
  ignoreBookingId?: string
}

function bookingsOf(db: Database, staffId: string, ignoreBookingId?: string) {
  return db.bookings.filter(
    (booking) =>
      booking.staffId === staffId &&
      booking.status !== 'cancelled' &&
      booking.id !== ignoreBookingId,
  )
}

function slotsFor(db: Database, request: Request, member: StoredStaff, date: string) {
  return calculateSlots({
    date,
    timeZone: request.business.timeZone,
    windows: member.weeklyHours.find((day) => day.weekday === weekdayOf(date))?.windows ?? [],
    busy: [
      ...bookingsOf(db, member.id, request.ignoreBookingId),
      ...db.timeOff.filter(({ staffId }) => staffId === member.id),
    ],
    durationMin: request.durationMin,
    stepMin: request.business.slotStepMin,
    now: request.now,
  })
}

export function findAvailability(
  db: Database,
  request: Request,
  from: string,
  days: number,
): Availability {
  return {
    days: dateRange(from, Math.min(Math.max(days, 1), MAX_DAYS)).map((date) => ({
      date,
      slots: mergeStaffSlots(
        request.staff.map((member) => ({
          staffId: member.id,
          slots: slotsFor(db, request, member, date),
        })),
      ),
    })),
  }
}

/**
 * Decides who takes a requested start time, or rejects it. With "anyone", the person with the
 * fewest bookings that day gets it. Runs inside the database lock, so the first request wins.
 */
export function claimSlot(
  db: Database,
  request: Request,
  startsAt: string,
): { member: StoredStaff; slot: Interval } {
  const date = toLocalDate(startsAt, request.business.timeZone)
  const free = request.staff
    .flatMap((member) => {
      const slot = slotsFor(db, request, member, date).find(
        (candidate) => Date.parse(candidate.startsAt) === Date.parse(startsAt),
      )
      return slot ? [{ member, slot }] : []
    })
    .sort((a, b) => dayLoad(a.member) - dayLoad(b.member))

  function dayLoad(member: StoredStaff) {
    return bookingsOf(db, member.id).filter(
      (booking) => toLocalDate(booking.startsAt, request.business.timeZone) === date,
    ).length
  }

  const winner = free[0]
  if (winner) return winner

  const wanted = {
    startsAt,
    endsAt: new Date(Date.parse(startsAt) + request.durationMin * MINUTE).toISOString(),
  }
  const isTaken = request.staff.some((member) =>
    bookingsOf(db, member.id, request.ignoreBookingId).some((booking) => overlaps(booking, wanted)),
  )
  throw isTaken
    ? new ProblemError(
        'slot-taken',
        409,
        'Slot taken',
        'Someone else just booked this time. Pick another one to continue.',
      )
    : new ProblemError(
        'slot-unavailable',
        409,
        'Slot unavailable',
        'This time is no longer offered. Pick another one to continue.',
      )
}

export function isWithinNotice(booking: StoredBooking, business: Business, now: number): boolean {
  return Date.parse(booking.startsAt) - now < business.cancellationNoticeHours * 60 * MINUTE
}
