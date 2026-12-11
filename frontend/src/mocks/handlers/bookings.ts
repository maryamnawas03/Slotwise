import {
  attendanceInputSchema,
  rescheduleInputSchema,
  type Booking,
  type BookingDetail,
} from '@/api/contract'
import { overlaps } from '@/domain/slots'
import { addDays, zonedToEpoch } from '@/domain/time'
import { claimSlot, findAvailability, isWithinNotice } from '../booking-rules'
import type { StoredBooking } from '../db'
import { notFound, ProblemError, requireMember, requireUser, route, type Context } from '../http'

export function toBooking({
  manageToken: _token,
  customerUserId: _user,
  ...booking
}: StoredBooking): Booking {
  return booking
}

type Access = 'customer' | 'business'

/** Customers reach a booking by account or manage token, staff by calendar, owners by tenant. */
function findBooking(context: Context): {
  booking: StoredBooking
  detail: BookingDetail
  access: Access
} {
  const { db, user, manageToken, now, param } = context
  const booking = db.bookings.find(({ id }) => id === param('id'))
  const business = db.businesses.find(({ id }) => id === booking?.businessId)
  // The same answer for "missing" and "not yours", so ids can't be probed.
  if (!booking || !business) throw notFound('booking')

  const isOwner = user?.role === 'owner' && user.businessId === business.id
  const isAssigned = user?.role === 'staff' && user.staffId === booking.staffId
  const isCustomer = user !== null && user.id === booking.customerUserId
  const access: Access | null =
    manageToken === booking.manageToken || isCustomer
      ? 'customer'
      : isOwner || isAssigned
        ? 'business'
        : null
  if (!access) throw notFound('booking')

  const isActive = booking.status === 'confirmed' && Date.parse(booking.startsAt) > now
  const canChange = isActive && (access === 'business' || !isWithinNotice(booking, business, now))
  return { booking, access, detail: { booking: toBooking(booking), business, canChange } }
}

function requireChangeable({ canChange, business }: BookingDetail) {
  if (canChange) return
  throw new ProblemError(
    'too-late',
    409,
    'Can’t be changed',
    `This booking can’t be changed online any more. Contact ${business.name} instead.`,
  )
}

function offerFor(
  { db, now }: Context,
  { booking, business }: BookingDetail,
  staffId: string | null,
) {
  return {
    business,
    now,
    durationMin: booking.durationMin,
    ignoreBookingId: booking.id,
    staff: db.staff.filter(
      (member) =>
        member.businessId === business.id &&
        (staffId === null ? member.serviceIds.includes(booking.serviceId) : member.id === staffId),
    ),
  }
}

export const bookingHandlers = [
  route('get', '/me/bookings', (context): BookingDetail[] => {
    const user = requireUser(context)
    const { db, now } = context
    return db.bookings
      .filter(({ customerUserId }) => customerUserId === user.id)
      .flatMap((booking) => {
        const business = db.businesses.find(({ id }) => id === booking.businessId)
        if (!business) return []
        const canChange =
          booking.status === 'confirmed' &&
          Date.parse(booking.startsAt) > now &&
          !isWithinNotice(booking, business, now)
        return [{ booking: toBooking(booking), business, canChange }]
      })
  }),

  route('get', '/bookings/:id', (context) => findBooking(context).detail),

  route('get', '/bookings/:id/availability', (context) => {
    const { detail } = findBooking(context)
    return findAvailability(
      context.db,
      offerFor(context, detail, context.query('staffId')),
      context.query('from') ?? '',
      Number(context.query('days') ?? 7),
    )
  }),

  route('post', '/bookings/:id/cancel', (context) => {
    const { booking, detail } = findBooking(context)
    requireChangeable(detail)
    booking.status = 'cancelled'
    context.changed(detail.business.slug)
    return toBooking(booking)
  }),

  route(
    'post',
    '/bookings/:id/reschedule',
    (context, input) => {
      const { booking, detail } = findBooking(context)
      requireChangeable(detail)
      const { member, slot } = claimSlot(
        context.db,
        offerFor(context, detail, input.staffId),
        input.startsAt,
      )
      Object.assign(booking, slot, { staffId: member.id, staffName: member.name })
      context.changed(detail.business.slug)
      return toBooking(booking)
    },
    { body: rescheduleInputSchema },
  ),

  route('get', '/business/bookings', (context) => {
    const { user, business } = requireMember(context, 'owner', 'staff')
    const from = context.query('from') ?? ''
    const until = addDays(from, Math.min(Number(context.query('days') ?? 7), 31))
    const range = {
      startsAt: new Date(zonedToEpoch(from, '00:00', business.timeZone)).toISOString(),
      endsAt: new Date(zonedToEpoch(until, '00:00', business.timeZone)).toISOString(),
    }
    return context.db.bookings
      .filter(
        (booking) =>
          booking.businessId === business.id &&
          booking.status !== 'cancelled' &&
          (user.role === 'owner' || booking.staffId === user.staffId) &&
          overlaps(booking, range),
      )
      .map(toBooking)
  }),

  route(
    'put',
    '/business/bookings/:id/attendance',
    (context, { status }) => {
      requireMember(context, 'owner', 'staff')
      const { booking, access, detail } = findBooking(context)
      if (access !== 'business') throw notFound('booking')
      if (booking.status === 'cancelled' || Date.parse(booking.startsAt) > context.now) {
        throw new ProblemError(
          'validation',
          409,
          'Not started',
          'You can record attendance once the appointment has started.',
        )
      }
      booking.status = status
      context.changed(detail.business.slug)
      return toBooking(booking)
    },
    { body: attendanceInputSchema },
  ),
]
