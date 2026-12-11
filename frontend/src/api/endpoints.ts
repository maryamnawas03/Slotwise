/** One function per API operation. Mirrors what Orval will generate from the OpenAPI file. */
import { z } from 'zod'
import { request, requestVoid } from './client'
import {
  availabilitySchema,
  bookingDetailSchema,
  bookingSchema,
  businessSchema,
  createdBookingSchema,
  dashboardSchema,
  publicBusinessSchema,
  serviceSchema,
  sessionSchema,
  staffSchema,
  timeOffSchema,
  type AttendanceInput,
  type AvailabilityQuery,
  type BusinessInput,
  type CreateBookingInput,
  type LoginInput,
  type RescheduleInput,
  type ServiceInput,
  type SignupInput,
  type StaffInput,
  type TimeOffInput,
  type WeeklyHours,
} from './contract'

export const api = {
  auth: {
    login: (body: LoginInput) => request('/auth/login', sessionSchema, { method: 'POST', body }),
    signup: (body: SignupInput) => request('/auth/signup', sessionSchema, { method: 'POST', body }),
  },

  publicPage: {
    business: (slug: string) => request(`/public/businesses/${slug}`, publicBusinessSchema),
    availability: (slug: string, query: AvailabilityQuery, signal?: AbortSignal) =>
      request(`/public/businesses/${slug}/availability`, availabilitySchema, {
        query: { ...query },
        ...(signal ? { signal } : {}),
      }),
    book: (slug: string, body: CreateBookingInput) =>
      request(`/public/businesses/${slug}/bookings`, createdBookingSchema, {
        method: 'POST',
        body,
      }),
  },

  bookings: {
    mine: () => request('/me/bookings', z.array(bookingDetailSchema)),
    get: (id: string, manageToken?: string) =>
      request(`/bookings/${id}`, bookingDetailSchema, { manageToken }),
    availability: (
      id: string,
      query: Pick<AvailabilityQuery, 'staffId' | 'from' | 'days'>,
      manageToken?: string,
    ) =>
      request(`/bookings/${id}/availability`, availabilitySchema, {
        query: { ...query },
        manageToken,
      }),
    cancel: (id: string, manageToken?: string) =>
      request(`/bookings/${id}/cancel`, bookingSchema, { method: 'POST', manageToken }),
    reschedule: (id: string, body: RescheduleInput, manageToken?: string) =>
      request(`/bookings/${id}/reschedule`, bookingSchema, { method: 'POST', body, manageToken }),
  },

  business: {
    get: () => request('/business', businessSchema),
    update: (body: BusinessInput) => request('/business', businessSchema, { method: 'PUT', body }),
    dashboard: () => request('/business/dashboard', dashboardSchema),
    bookings: (query: { from: string; days: number }) =>
      request('/business/bookings', z.array(bookingSchema), { query }),
    setAttendance: (id: string, body: AttendanceInput) =>
      request(`/business/bookings/${id}/attendance`, bookingSchema, { method: 'PUT', body }),
  },

  services: {
    list: () => request('/business/services', z.array(serviceSchema)),
    create: (body: ServiceInput) =>
      request('/business/services', serviceSchema, { method: 'POST', body }),
    update: (id: string, body: ServiceInput) =>
      request(`/business/services/${id}`, serviceSchema, { method: 'PUT', body }),
    remove: (id: string) => requestVoid(`/business/services/${id}`, { method: 'DELETE' }),
  },

  staff: {
    list: () => request('/business/staff', z.array(staffSchema)),
    create: (body: StaffInput) => request('/business/staff', staffSchema, { method: 'POST', body }),
    update: (id: string, body: StaffInput) =>
      request(`/business/staff/${id}`, staffSchema, { method: 'PUT', body }),
    remove: (id: string) => requestVoid(`/business/staff/${id}`, { method: 'DELETE' }),
    setHours: (id: string, body: WeeklyHours) =>
      request(`/business/staff/${id}/hours`, staffSchema, { method: 'PUT', body }),
  },

  timeOff: {
    list: () => request('/business/time-off', z.array(timeOffSchema)),
    create: (staffId: string, body: TimeOffInput) =>
      request(`/business/staff/${staffId}/time-off`, timeOffSchema, { method: 'POST', body }),
    remove: (id: string) => requestVoid(`/business/time-off/${id}`, { method: 'DELETE' }),
  },
}
