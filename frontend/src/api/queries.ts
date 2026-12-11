import { keepPreviousData, queryOptions, useMutation, useQueryClient } from '@tanstack/react-query'
import type {
  AttendanceInput,
  AvailabilityQuery,
  BusinessInput,
  CreateBookingInput,
  RescheduleInput,
  ServiceInput,
  StaffInput,
  TimeOffInput,
  WeeklyHours,
} from './contract'
import { api } from './endpoints'
import { getSession } from './session'

/** Keys that start with `live` are refetched whenever the business or its bookings change anywhere. */
const viewer = () => getSession()?.user.id ?? 'guest'

export const queries = {
  publicBusiness: (slug: string) =>
    queryOptions({
      queryKey: ['live', 'public-business', slug],
      queryFn: () => api.publicPage.business(slug),
    }),
  availability: (slug: string, query: AvailabilityQuery) =>
    queryOptions({
      queryKey: ['live', 'availability', slug, query],
      queryFn: ({ signal }) => api.publicPage.availability(slug, query, signal),
      staleTime: 0,
    }),
  bookingAvailability: (
    id: string,
    query: Pick<AvailabilityQuery, 'staffId' | 'from' | 'days'>,
    manageToken?: string,
  ) =>
    queryOptions({
      queryKey: ['live', 'booking-availability', id, query],
      queryFn: () => api.bookings.availability(id, query, manageToken),
      staleTime: 0,
    }),
  booking: (id: string, manageToken?: string) =>
    queryOptions({
      queryKey: ['live', 'booking', id, viewer()],
      queryFn: () => api.bookings.get(id, manageToken),
    }),
  myBookings: () =>
    queryOptions({ queryKey: ['live', 'my-bookings', viewer()], queryFn: api.bookings.mine }),

  business: () => queryOptions({ queryKey: ['business', viewer()], queryFn: api.business.get }),
  dashboard: () =>
    queryOptions({ queryKey: ['live', 'dashboard', viewer()], queryFn: api.business.dashboard }),
  bookings: (query: { from: string; days: number }) =>
    queryOptions({
      queryKey: ['live', 'bookings', viewer(), query],
      queryFn: () => api.business.bookings(query),
      placeholderData: keepPreviousData,
    }),
  services: () => queryOptions({ queryKey: ['services', viewer()], queryFn: api.services.list }),
  staff: () => queryOptions({ queryKey: ['staff', viewer()], queryFn: api.staff.list }),
  timeOff: () => queryOptions({ queryKey: ['time-off', viewer()], queryFn: api.timeOff.list }),
}

/** Every mutation changes data that several screens share, so refresh whatever is on screen. */
function useApiMutation<TInput, TOutput>(mutationFn: (input: TInput) => Promise<TOutput>) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn,
    onSettled: () => {
      void queryClient.invalidateQueries()
    },
  })
}

export const useCreateBooking = (slug: string) =>
  useApiMutation((input: CreateBookingInput) => api.publicPage.book(slug, input))

export const useCancelBooking = (manageToken?: string) =>
  useApiMutation((id: string) => api.bookings.cancel(id, manageToken))

export const useRescheduleBooking = (id: string, manageToken?: string) =>
  useApiMutation((input: RescheduleInput) => api.bookings.reschedule(id, input, manageToken))

export const useSetAttendance = () =>
  useApiMutation(({ id, ...input }: AttendanceInput & { id: string }) =>
    api.business.setAttendance(id, input),
  )

export const useUpdateBusiness = () =>
  useApiMutation((input: BusinessInput) => api.business.update(input))

export const useSaveService = (id?: string) =>
  useApiMutation((input: ServiceInput) =>
    id ? api.services.update(id, input) : api.services.create(input),
  )
export const useRemoveService = () => useApiMutation((id: string) => api.services.remove(id))

export const useSaveStaff = (id?: string) =>
  useApiMutation((input: StaffInput) =>
    id ? api.staff.update(id, input) : api.staff.create(input),
  )
export const useRemoveStaff = () => useApiMutation((id: string) => api.staff.remove(id))

export const useSetHours = (staffId: string) =>
  useApiMutation((input: WeeklyHours) => api.staff.setHours(staffId, input))

export const useAddTimeOff = (staffId: string) =>
  useApiMutation((input: TimeOffInput) => api.timeOff.create(staffId, input))
export const useRemoveTimeOff = () => useApiMutation((id: string) => api.timeOff.remove(id))
