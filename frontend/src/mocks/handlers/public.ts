import { createBookingInputSchema, type PublicBusiness } from '@/api/contract'
import { claimSlot, findAvailability } from '../booking-rules'
import type { StoredBooking } from '../db'
import { notFound, route, type Context } from '../http'
import { toBooking } from './bookings'

function findBusiness({ db, param }: Context) {
  const business = db.businesses.find(({ slug }) => slug === param('slug'))
  if (!business) throw notFound('business')
  return business
}

function findOffer(
  context: Context,
  businessId: string,
  serviceId: string,
  staffId: string | null,
) {
  const { db } = context
  const service = db.services.find(
    (candidate) => candidate.id === serviceId && candidate.businessId === businessId,
  )
  if (!service) throw notFound('service')
  const staff = db.staff.filter(
    (member) =>
      member.businessId === businessId &&
      member.serviceIds.includes(serviceId) &&
      (staffId === null || member.id === staffId),
  )
  if (staffId !== null && staff.length === 0) throw notFound('staff member')
  return { service, staff }
}

export const publicHandlers = [
  route('get', '/public/businesses/:slug', (context): PublicBusiness => {
    const business = findBusiness(context)
    const staff = context.db.staff.filter(({ businessId }) => businessId === business.id)
    return {
      ...business,
      // Only offer what can actually be booked.
      services: context.db.services
        .filter(({ businessId }) => businessId === business.id)
        .filter(({ id }) => staff.some(({ serviceIds }) => serviceIds.includes(id))),
      staff: staff.map(({ id, name, title, serviceIds }) => ({ id, name, title, serviceIds })),
    }
  }),

  route('get', '/public/businesses/:slug/availability', (context) => {
    const business = findBusiness(context)
    const { service, staff } = findOffer(
      context,
      business.id,
      context.query('serviceId') ?? '',
      context.query('staffId'),
    )
    return findAvailability(
      context.db,
      { business, staff, durationMin: service.durationMin, now: context.now },
      context.query('from') ?? '',
      Number(context.query('days') ?? 7),
    )
  }),

  route(
    'post',
    '/public/businesses/:slug/bookings',
    (context, input) => {
      const { db, now, user, changed } = context
      const business = findBusiness(context)
      const { service, staff } = findOffer(context, business.id, input.serviceId, input.staffId)
      const { member, slot } = claimSlot(
        db,
        { business, staff, durationMin: service.durationMin, now },
        input.startsAt,
      )
      const booking: StoredBooking = {
        id: crypto.randomUUID(),
        businessId: business.id,
        staffId: member.id,
        staffName: member.name,
        serviceId: service.id,
        serviceName: service.name,
        durationMin: service.durationMin,
        price: service.price,
        ...slot,
        status: 'confirmed',
        customer: input.customer,
        manageToken: crypto.randomUUID(),
        customerUserId: user?.role === 'customer' ? user.id : null,
      }
      db.bookings.push(booking)
      changed(business.slug)
      return { booking: toBooking(booking), manageToken: booking.manageToken }
    },
    { body: createBookingInputSchema, status: 201 },
  ),
]
