/**
 * The API contract. Every request and response is described here once: the client validates
 * against it, the mock server implements it, and the Spring Boot API has to match it.
 * Instants are ISO-8601 UTC strings. Dates and times of day are in the business's time zone.
 */
import { z } from 'zod'
import { timeToMinutes } from '@/domain/time'

const id = z.string().min(1)
const instant = z.iso.datetime()
const localDate = z.iso.date()
const localTime = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Use a time like 09:30')
const requiredText = (message: string, max = 80) =>
  z.string().trim().min(1, message).max(max, `Keep this under ${max} characters`)
const email = z.email('Enter an email address like name@example.com')

/* ---------- Accounts ---------- */

export const roleSchema = z.enum(['owner', 'staff', 'customer'])
export type Role = z.infer<typeof roleSchema>

export const userSchema = z.object({
  id,
  name: z.string(),
  email: z.string(),
  role: roleSchema,
  /** Set for owners and staff. */
  businessId: id.nullable(),
  /** Set when the user also appears on the calendar. */
  staffId: id.nullable(),
})
export type User = z.infer<typeof userSchema>

export const sessionSchema = z.object({ token: z.string(), user: userSchema })
export type Session = z.infer<typeof sessionSchema>

export const loginInputSchema = z.object({
  email,
  password: z.string().min(1, 'Enter your password'),
})
export type LoginInput = z.infer<typeof loginInputSchema>

const signupBase = z.object({
  name: requiredText('Enter your name'),
  email,
  password: z.string().min(8, 'Use at least 8 characters'),
})
export const signupInputSchema = z.discriminatedUnion('role', [
  signupBase.extend({
    role: z.literal('owner'),
    businessName: requiredText('Enter your business name'),
    timeZone: z.string().min(1),
  }),
  signupBase.extend({ role: z.literal('customer') }),
])
export type SignupInput = z.infer<typeof signupInputSchema>

/* ---------- Business setup ---------- */

export const businessSchema = z.object({
  id,
  slug: z.string(),
  name: z.string(),
  tagline: z.string(),
  address: z.string(),
  phone: z.string(),
  timeZone: z.string(),
  currency: z.string().length(3),
  slotStepMin: z.number().int().positive(),
  /** Customers can change a booking until this many hours before it starts. */
  cancellationNoticeHours: z.number().int().nonnegative(),
})
export type Business = z.infer<typeof businessSchema>

export const businessInputSchema = z.object({
  name: requiredText('Enter your business name'),
  tagline: z.string().trim().max(120, 'Keep this under 120 characters'),
  address: z.string().trim().max(160, 'Keep this under 160 characters'),
  phone: z.string().trim().max(30, 'Keep this under 30 characters'),
  timeZone: z.string().min(1, 'Choose a time zone'),
  currency: z.string().length(3),
  cancellationNoticeHours: z.number().int().min(0).max(168),
})
export type BusinessInput = z.infer<typeof businessInputSchema>

export const serviceSchema = z.object({
  id,
  name: z.string(),
  description: z.string(),
  durationMin: z.number().int().positive(),
  /** In major units of the business currency. */
  price: z.number().nonnegative(),
})
export type Service = z.infer<typeof serviceSchema>

export const serviceInputSchema = z.object({
  name: requiredText('Enter a service name'),
  description: z.string().trim().max(140, 'Keep this under 140 characters'),
  durationMin: z
    .number({ error: 'Enter the length in minutes' })
    .int('Use whole minutes')
    .min(5, 'Use at least 5 minutes')
    .max(480, 'Use 480 minutes or less'),
  price: z
    .number({ error: 'Enter a price, or 0 if it is free' })
    .min(0, 'Use 0 or more')
    .max(10_000_000, 'Use a smaller price'),
  /** Who does it. A service nobody does stays hidden from customers. */
  staffIds: z.array(id),
})
export type ServiceInput = z.infer<typeof serviceInputSchema>

export const timeWindowSchema = z.object({ start: localTime, end: localTime })

export const workingDaySchema = z.object({
  weekday: z.literal([1, 2, 3, 4, 5, 6, 7]),
  windows: z.array(timeWindowSchema).max(4),
})

export const weeklyHoursSchema = z
  .array(workingDaySchema)
  .length(7)
  .superRefine((days, context) => {
    days.forEach((day, dayIndex) => {
      day.windows.forEach((window, index) => {
        const path = [dayIndex, 'windows', index, 'end']
        const start = timeToMinutes(window.start)
        if (timeToMinutes(window.end) <= start) {
          context.addIssue({ code: 'custom', path, message: 'End must be after start' })
        }
        const previous = day.windows[index - 1]
        if (previous && start < timeToMinutes(previous.end)) {
          context.addIssue({ code: 'custom', path, message: 'Overlaps the shift before it' })
        }
      })
    })
  })
export type WeeklyHours = z.infer<typeof weeklyHoursSchema>

export const staffSchema = z.object({
  id,
  name: z.string(),
  title: z.string(),
  serviceIds: z.array(id),
  weeklyHours: z.array(workingDaySchema),
})
export type Staff = z.infer<typeof staffSchema>

export const staffInputSchema = z.object({
  name: requiredText('Enter a name'),
  title: z.string().trim().max(60, 'Keep this under 60 characters'),
  serviceIds: z.array(id).min(1, 'Choose at least one service'),
})
export type StaffInput = z.infer<typeof staffInputSchema>

export const timeOffSchema = z.object({
  id,
  staffId: id,
  startsAt: instant,
  endsAt: instant,
  reason: z.string(),
})
export type TimeOff = z.infer<typeof timeOffSchema>

/** Whole days, inclusive on both ends. */
export const timeOffInputSchema = z
  .object({
    from: localDate.or(z.literal('')).refine(Boolean, 'Choose the first day'),
    to: localDate.or(z.literal('')).refine(Boolean, 'Choose the last day'),
    reason: z.string().trim().max(60, 'Keep this under 60 characters'),
  })
  .refine((value) => !value.from || !value.to || value.to >= value.from, {
    path: ['to'],
    message: 'The last day can’t be before the first',
  })
export type TimeOffInput = z.infer<typeof timeOffInputSchema>

/* ---------- Public booking page ---------- */

export const publicBusinessSchema = businessSchema.extend({
  services: z.array(serviceSchema),
  staff: z.array(staffSchema.omit({ weeklyHours: true })),
})
export type PublicBusiness = z.infer<typeof publicBusinessSchema>
export type PublicStaff = PublicBusiness['staff'][number]

export const slotSchema = z.object({
  startsAt: instant,
  endsAt: instant,
  /** Everyone who could take this slot. */
  staffIds: z.array(id),
})
export type Slot = z.infer<typeof slotSchema>

export const availabilitySchema = z.object({
  days: z.array(z.object({ date: localDate, slots: z.array(slotSchema) })),
})
export type Availability = z.infer<typeof availabilitySchema>

export interface AvailabilityQuery {
  serviceId: string
  /** Null means anyone available. */
  staffId: string | null
  from: string
  days: number
}

export const customerDetailsSchema = z.object({
  name: requiredText('Enter your name'),
  email,
  phone: z
    .string()
    .trim()
    .regex(/^\+?[\d\s()-]{7,20}$/, 'Enter a phone number, digits only')
    .or(z.literal('')),
})
export type CustomerDetails = z.infer<typeof customerDetailsSchema>

export const createBookingInputSchema = z.object({
  serviceId: id,
  staffId: id.nullable(),
  startsAt: instant,
  customer: customerDetailsSchema,
})
export type CreateBookingInput = z.infer<typeof createBookingInputSchema>

/* ---------- Bookings ---------- */

export const bookingStatusSchema = z.enum(['confirmed', 'completed', 'no_show', 'cancelled'])
export type BookingStatus = z.infer<typeof bookingStatusSchema>

export const bookingSchema = z.object({
  id,
  businessId: id,
  staffId: id,
  staffName: z.string(),
  serviceId: id,
  /** Copied when booked, so later edits to the service do not rewrite history. */
  serviceName: z.string(),
  durationMin: z.number().int(),
  price: z.number(),
  startsAt: instant,
  endsAt: instant,
  status: bookingStatusSchema,
  customer: z.object({ name: z.string(), email: z.string(), phone: z.string() }),
})
export type Booking = z.infer<typeof bookingSchema>

export const bookingDetailSchema = z.object({
  booking: bookingSchema,
  business: businessSchema,
  /** False once the cancellation notice has passed or the booking is no longer active. */
  canChange: z.boolean(),
})
export type BookingDetail = z.infer<typeof bookingDetailSchema>

/** The manage token lets someone without an account change their own booking. */
export const createdBookingSchema = z.object({ booking: bookingSchema, manageToken: z.string() })
export type CreatedBooking = z.infer<typeof createdBookingSchema>

export const rescheduleInputSchema = z.object({ startsAt: instant, staffId: id.nullable() })
export type RescheduleInput = z.infer<typeof rescheduleInputSchema>

export const attendanceInputSchema = z.object({ status: z.enum(['completed', 'no_show']) })
export type AttendanceInput = z.infer<typeof attendanceInputSchema>

/* ---------- Dashboard ---------- */

export const dashboardSchema = z.object({
  week: z.array(z.object({ date: localDate, bookings: z.number(), lastWeek: z.number() })),
  expectedRevenue: z.number(),
  busiestHours: z.array(
    z.object({ weekday: z.number(), hour: z.number(), averageBookings: z.number() }),
  ),
  noShows: z.array(z.object({ weekStart: localDate, finished: z.number(), missed: z.number() })),
})
export type Dashboard = z.infer<typeof dashboardSchema>

/* ---------- Errors (RFC 9457, the format Spring Boot uses) ---------- */

export const problemCodes = [
  'validation',
  'unauthenticated',
  'invalid-credentials',
  'forbidden',
  'not-found',
  'email-taken',
  'slot-taken',
  'slot-unavailable',
  'too-late',
  'has-bookings',
  'unknown',
] as const

export const problemSchema = z.object({
  type: z.enum(problemCodes).catch('unknown'),
  title: z.string(),
  status: z.number(),
  detail: z.string(),
})
export type Problem = z.infer<typeof problemSchema>
export type ProblemCode = (typeof problemCodes)[number]
