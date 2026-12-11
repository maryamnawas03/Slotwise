import {
  businessInputSchema,
  serviceInputSchema,
  staffInputSchema,
  timeOffInputSchema,
  weeklyHoursSchema,
  type Service,
  type Staff,
  type TimeOff,
} from '@/api/contract'
import { overlaps } from '@/domain/slots'
import { addDays, zonedToEpoch } from '@/domain/time'
import { buildDashboard } from '../dashboard'
import type { StoredService, StoredStaff, StoredTimeOff } from '../db'
import { notFound, ProblemError, requireMember, route, type Context } from '../http'

const toService = ({ businessId: _, ...service }: StoredService): Service => service
const toStaff = ({ businessId: _, ...member }: StoredStaff): Staff => member
const toTimeOff = ({ businessId: _, ...entry }: StoredTimeOff): TimeOff => entry

function findMember(context: Context, businessId: string) {
  const member = context.db.staff.find(
    ({ id, businessId: tenant }) => id === context.param('id') && tenant === businessId,
  )
  if (!member) throw notFound('staff member')
  return member
}

/** Staff manage their own hours and days off. Owners manage everyone's. */
function findManagedMember(context: Context) {
  const { user, business } = requireMember(context, 'owner', 'staff')
  const member = findMember(context, business.id)
  if (user.role === 'staff' && user.staffId !== member.id) throw notFound('staff member')
  return { member, business }
}

function assignService(
  context: Context,
  serviceId: string,
  businessId: string,
  staffIds: string[],
) {
  for (const member of context.db.staff) {
    if (member.businessId !== businessId) continue
    const others = member.serviceIds.filter((id) => id !== serviceId)
    member.serviceIds = staffIds.includes(member.id) ? [...others, serviceId] : others
  }
}

const isUpcoming = (now: number) => (booking: { status: string; endsAt: string }) =>
  booking.status === 'confirmed' && Date.parse(booking.endsAt) > now

const plural = (count: number) => (count === 1 ? '1 booking' : `${count} bookings`)

export const businessHandlers = [
  route('get', '/business', (context) => requireMember(context, 'owner', 'staff').business),

  route(
    'put',
    '/business',
    (context, input) => {
      const { business } = requireMember(context, 'owner')
      Object.assign(business, input)
      context.changed(business.slug)
      return business
    },
    { body: businessInputSchema },
  ),

  route('get', '/business/dashboard', (context) => {
    const { business } = requireMember(context, 'owner')
    return buildDashboard(
      context.db.bookings.filter(({ businessId }) => businessId === business.id),
      business.timeZone,
      context.now,
    )
  }),

  route('get', '/business/services', (context) => {
    const { business } = requireMember(context, 'owner', 'staff')
    return context.db.services.filter(({ businessId }) => businessId === business.id).map(toService)
  }),

  route(
    'post',
    '/business/services',
    (context, { staffIds, ...input }) => {
      const { business } = requireMember(context, 'owner')
      const service = { id: crypto.randomUUID(), businessId: business.id, ...input }
      context.db.services.push(service)
      assignService(context, service.id, business.id, staffIds)
      context.changed(business.slug)
      return toService(service)
    },
    { body: serviceInputSchema, status: 201 },
  ),

  route(
    'put',
    '/business/services/:id',
    (context, { staffIds, ...input }) => {
      const { business } = requireMember(context, 'owner')
      const service = context.db.services.find(
        ({ id, businessId }) => id === context.param('id') && businessId === business.id,
      )
      if (!service) throw notFound('service')
      Object.assign(service, input)
      assignService(context, service.id, business.id, staffIds)
      context.changed(business.slug)
      return toService(service)
    },
    { body: serviceInputSchema },
  ),

  route('delete', '/business/services/:id', (context) => {
    const { business } = requireMember(context, 'owner')
    const { db } = context
    const index = db.services.findIndex(
      ({ id, businessId }) => id === context.param('id') && businessId === business.id,
    )
    if (index < 0) throw notFound('service')
    // Existing bookings keep their own copy of the name, length and price.
    db.services.splice(index, 1)
    for (const member of db.staff) {
      member.serviceIds = member.serviceIds.filter((id) => id !== context.param('id'))
    }
    context.changed(business.slug)
  }),

  route('get', '/business/staff', (context) => {
    const { business } = requireMember(context, 'owner', 'staff')
    return context.db.staff.filter(({ businessId }) => businessId === business.id).map(toStaff)
  }),

  route(
    'post',
    '/business/staff',
    (context, input) => {
      const { business } = requireMember(context, 'owner')
      const office = [{ start: '09:00', end: '17:00' }]
      const member: StoredStaff = {
        id: crypto.randomUUID(),
        businessId: business.id,
        ...input,
        weeklyHours: ([1, 2, 3, 4, 5, 6, 7] as const).map((weekday) => ({
          weekday,
          windows: weekday <= 5 ? structuredClone(office) : [],
        })),
      }
      context.db.staff.push(member)
      context.changed(business.slug)
      return toStaff(member)
    },
    { body: staffInputSchema, status: 201 },
  ),

  route(
    'put',
    '/business/staff/:id',
    (context, input) => {
      const { business } = requireMember(context, 'owner')
      const member = findMember(context, business.id)
      Object.assign(member, input)
      context.changed(business.slug)
      return toStaff(member)
    },
    { body: staffInputSchema },
  ),

  route('delete', '/business/staff/:id', (context) => {
    const { business } = requireMember(context, 'owner')
    const member = findMember(context, business.id)
    const { db, now } = context
    const upcoming = db.bookings
      .filter(({ staffId }) => staffId === member.id)
      .filter(isUpcoming(now))
    if (upcoming.length > 0) {
      throw new ProblemError(
        'has-bookings',
        409,
        'Has bookings',
        `${member.name} still has ${plural(upcoming.length)} coming up. Move or cancel those first.`,
      )
    }
    db.staff = db.staff.filter(({ id }) => id !== member.id)
    db.timeOff = db.timeOff.filter(({ staffId }) => staffId !== member.id)
    context.changed(business.slug)
  }),

  route(
    'put',
    '/business/staff/:id/hours',
    (context, weeklyHours) => {
      const { member, business } = findManagedMember(context)
      member.weeklyHours = weeklyHours
      context.changed(business.slug)
      return toStaff(member)
    },
    { body: weeklyHoursSchema },
  ),

  route('get', '/business/time-off', (context) => {
    const { business } = requireMember(context, 'owner', 'staff')
    return context.db.timeOff.filter(({ businessId }) => businessId === business.id).map(toTimeOff)
  }),

  route(
    'post',
    '/business/staff/:id/time-off',
    (context, { from, to, reason }) => {
      const { member, business } = findManagedMember(context)
      const { db, now } = context
      const entry: StoredTimeOff = {
        id: crypto.randomUUID(),
        businessId: business.id,
        staffId: member.id,
        startsAt: new Date(zonedToEpoch(from, '00:00', business.timeZone)).toISOString(),
        endsAt: new Date(zonedToEpoch(addDays(to, 1), '00:00', business.timeZone)).toISOString(),
        reason,
      }
      const conflicts = db.bookings
        .filter(({ staffId }) => staffId === member.id)
        .filter(isUpcoming(now))
        .filter((booking) => overlaps(booking, entry))
      if (conflicts.length > 0) {
        throw new ProblemError(
          'has-bookings',
          409,
          'Has bookings',
          `${member.name} has ${plural(conflicts.length)} in this period. Move or cancel those first.`,
        )
      }
      db.timeOff.push(entry)
      context.changed(business.slug)
      return toTimeOff(entry)
    },
    { body: timeOffInputSchema, status: 201 },
  ),

  route('delete', '/business/time-off/:id', (context) => {
    const { user, business } = requireMember(context, 'owner', 'staff')
    const { db } = context
    const entry = db.timeOff.find(
      ({ id, businessId }) => id === context.param('id') && businessId === business.id,
    )
    if (!entry || (user.role === 'staff' && user.staffId !== entry.staffId)) {
      throw notFound('day off')
    }
    db.timeOff = db.timeOff.filter(({ id }) => id !== entry.id)
    context.changed(business.slug)
  }),
]
