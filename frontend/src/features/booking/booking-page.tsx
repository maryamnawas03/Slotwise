import { useQuery } from '@tanstack/react-query'
import { useNavigate } from '@tanstack/react-router'
import { MapPin, Phone, Store } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useRef, type RefObject } from 'react'
import type { PublicBusiness, Slot } from '@/api/contract'
import { useLiveBusiness } from '@/api/live'
import { queries, useCreateBooking } from '@/api/queries'
import { EmptyState } from '@/components/ui/states'
import { addDays, toLocalDate } from '@/domain/time'
import {
  cityOf,
  deviceTimeZone,
  formatDay,
  formatDuration,
  formatPrice,
  formatTime,
} from '@/lib/format'
import { DetailsStep } from './details-step'
import { ServiceStep } from './service-step'
import { SlotPicker } from './slot-picker'
import { ANYONE, StaffStep } from './staff-step'
import { Ticket, TicketRow } from './ticket'

/** The choices live in the URL, so Back, refresh and sharing a link all work. */
export interface BookingSearch {
  service?: string | undefined
  staff?: string | undefined
  slot?: string | undefined
}

const stepTitles = {
  service: 'What would you like to book?',
  staff: 'Who would you like to see?',
  time: 'When suits you?',
  details: 'Who is the booking for?',
}
type Step = keyof typeof stepTitles

export function BookingPage({
  business,
  search,
  onSearchChange,
}: {
  business: PublicBusiness
  search: BookingSearch
  onSearchChange: (search: BookingSearch) => void
}) {
  useLiveBusiness(business.slug)
  const navigate = useNavigate()
  const createBooking = useCreateBooking(business.slug)
  const { timeZone } = business

  const service = business.services.find(({ id }) => id === search.service)
  const offeredBy = business.staff.filter((member) =>
    service ? member.serviceIds.includes(service.id) : false,
  )
  // With one person there is nothing to choose.
  const onlyMember = offeredBy.length === 1 ? offeredBy[0] : undefined
  const member = onlyMember ?? offeredBy.find(({ id }) => id === search.staff)
  const hasStaffChoice = member !== undefined || search.staff === ANYONE
  const startsAt = service && hasStaffChoice ? search.slot : undefined

  const step: Step = !service
    ? 'service'
    : !hasStaffChoice
      ? 'staff'
      : !startsAt
        ? 'time'
        : 'details'

  const availability = (range: { from: string; days: number }) =>
    queries.availability(business.slug, {
      serviceId: service?.id ?? '',
      staffId: member?.id ?? null,
      ...range,
    })

  // Watch the chosen time while the form is open, so a lost slot shows up before submitting.
  const chosenDate = startsAt ? toLocalDate(startsAt, timeZone) : toLocalDate(0, timeZone)
  const nearby = useQuery({
    ...availability({ from: addDays(chosenDate, -1), days: 4 }),
    enabled: step === 'details',
  })
  const nearbySlots = nearby.data?.days.flatMap((day) => day.slots) ?? []
  const isMine = createBooking.isPending || createBooking.isSuccess
  const isTaken =
    step === 'details' &&
    nearby.isSuccess &&
    !isMine &&
    !nearbySlots.some((slot) => slot.startsAt === startsAt)
  const distance = (slot: Slot) => Math.abs(Date.parse(slot.startsAt) - Date.parse(startsAt ?? ''))
  const alternatives = nearbySlots.toSorted((a, b) => distance(a) - distance(b)).slice(0, 3)

  // Focus follows the visitor from step to step, but is left alone on page load.
  const hasMoved = useRef(false)
  const lastStep = useRef(step)
  useEffect(() => {
    if (lastStep.current === step) return
    lastStep.current = step
    hasMoved.current = true
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }, [step])

  if (business.services.length === 0) {
    return (
      <EmptyState
        icon={Store}
        title={`${business.name} isn’t taking bookings yet`}
        description="They’re still setting up their services. Check back soon."
      />
    )
  }

  const deviceZone = deviceTimeZone()
  const localTime = startsAt && formatTime(startsAt, deviceZone)
  const showLocalTime = startsAt && localTime !== formatTime(startsAt, timeZone)

  return (
    <div className="mx-auto grid w-full max-w-6xl gap-x-12 gap-y-6 px-4 pt-4 pb-16 sm:px-6 lg:grid-cols-[minmax(0,1fr)_22rem] lg:pt-8">
      <header className="lg:col-span-2">
        <h1 className="text-3xl font-bold sm:text-4xl">{business.name}</h1>
        {business.tagline && <p className="mt-2 text-muted-foreground">{business.tagline}</p>}
        <ul className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-sm text-muted-foreground">
          {business.address && (
            <li className="flex items-center gap-1.5">
              <MapPin className="size-4" aria-hidden />
              {business.address}
            </li>
          )}
          {business.phone && (
            <li className="flex items-center gap-1.5">
              <Phone className="size-4" aria-hidden />
              <a href={`tel:${business.phone}`} className="py-1 hover:text-foreground">
                {business.phone}
              </a>
            </li>
          )}
        </ul>
      </header>

      <aside
        aria-label="Your booking"
        className={step === 'service' ? 'hidden lg:order-2 lg:block' : 'lg:order-2'}
      >
        <Ticket
          className="lg:sticky lg:top-6"
          header={
            <div className="flex items-baseline justify-between gap-4">
              <h2 className="font-semibold">Your booking</h2>
              {service && (
                <p className="font-semibold tabular-nums">
                  {formatPrice(service.price, business.currency)}
                </p>
              )}
            </div>
          }
        >
          <dl>
            <TicketRow
              label="Service"
              value={service?.name}
              detail={service && formatDuration(service.durationMin)}
              onChange={
                service &&
                (() => {
                  onSearchChange({})
                })
              }
            />
            <TicketRow
              label="With"
              value={member?.name ?? (search.staff === ANYONE ? 'Anyone available' : undefined)}
              onChange={
                hasStaffChoice && !onlyMember
                  ? () => {
                      onSearchChange({ service: service?.id })
                    }
                  : undefined
              }
            />
            <TicketRow
              label="Time"
              value={
                startsAt
                  ? `${formatDay(startsAt, timeZone)}, ${formatTime(startsAt, timeZone)}`
                  : undefined
              }
              detail={
                showLocalTime &&
                `${cityOf(timeZone)} time. ${formatDay(startsAt, deviceZone, 'short')}, ${localTime} where you are.`
              }
              onChange={
                startsAt
                  ? () => {
                      onSearchChange({ ...search, slot: undefined })
                    }
                  : undefined
              }
            />
          </dl>
        </Ticket>
      </aside>

      <AnimatePresence mode="wait" initial={false}>
        <motion.section
          key={step}
          initial={{ opacity: 0, x: 16 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: -8, transition: { duration: 0.12 } }}
          transition={{ duration: 0.25, ease: [0.2, 0.8, 0.2, 1] }}
          aria-labelledby="step-heading"
          className="min-w-0 lg:order-1"
        >
          <StepHeading title={stepTitles[step]} hasMoved={hasMoved} />
          {step === 'service' && (
            <ServiceStep
              business={business}
              onSelect={(id) => {
                onSearchChange({ service: id })
              }}
            />
          )}
          {step === 'staff' && (
            <StaffStep
              staff={offeredBy}
              toneOf={(id) => business.staff.findIndex((candidate) => candidate.id === id)}
              onSelect={(id) => {
                onSearchChange({ service: service?.id, staff: id })
              }}
            />
          )}
          {step === 'time' && (
            <SlotPicker
              timeZone={timeZone}
              availability={availability}
              onSelect={(slot) => {
                onSearchChange({ ...search, slot: slot.startsAt })
              }}
            />
          )}
          {step === 'details' && service && startsAt && (
            <DetailsStep
              timeZone={timeZone}
              startsAt={startsAt}
              isTaken={isTaken}
              alternatives={alternatives}
              pending={isMine}
              error={createBooking.error}
              onPickAnother={(slot) => {
                createBooking.reset()
                onSearchChange({ ...search, slot: slot.startsAt })
              }}
              onSeeAll={() => {
                createBooking.reset()
                onSearchChange({ ...search, slot: undefined })
              }}
              onSubmit={(customer) => {
                createBooking.mutate(
                  { serviceId: service.id, staffId: member?.id ?? null, startsAt, customer },
                  {
                    onSuccess: ({ booking, manageToken }) => {
                      void navigate({
                        to: '/bookings/$id',
                        params: { id: booking.id },
                        search: { token: manageToken, booked: true },
                        replace: true,
                      })
                    },
                  },
                )
              }}
            />
          )}
        </motion.section>
      </AnimatePresence>
    </div>
  )
}

/** Takes focus when it mounts, which is after the previous step has finished leaving. */
function StepHeading({ title, hasMoved }: { title: string; hasMoved: RefObject<boolean> }) {
  const ref = useRef<HTMLHeadingElement>(null)
  useEffect(() => {
    if (hasMoved.current) ref.current?.focus({ preventScroll: true })
  }, [hasMoved])
  return (
    <h2
      id="step-heading"
      ref={ref}
      tabIndex={-1}
      className="mb-5 text-xl font-semibold outline-none"
    >
      {title}
    </h2>
  )
}
