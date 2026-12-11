import { Link } from '@tanstack/react-router'
import { Check } from 'lucide-react'
import { motion } from 'motion/react'
import { useState } from 'react'
import type { BookingDetail } from '@/api/contract'
import { useLiveBusiness } from '@/api/live'
import { Button } from '@/components/ui/button'
import { cityOf, formatDay, formatDuration, formatPrice, formatTime } from '@/lib/format'
import { Ticket, TicketRow } from '../booking/ticket'
import { CancelDialog } from './cancel-dialog'
import { RescheduleSheet } from './reschedule-sheet'

const headings = {
  confirmed: 'Your booking',
  completed: 'This booking is complete',
  no_show: 'This booking was missed',
  cancelled: 'This booking is cancelled',
}

/** One page for "you're booked" and for changing the booking later. */
export function ManagePage({
  detail,
  manageToken,
  justBooked,
}: {
  detail: BookingDetail
  manageToken?: string | undefined
  justBooked: boolean
}) {
  const { booking, business, canChange } = detail
  const [dialog, setDialog] = useState<'reschedule' | 'cancel' | null>(null)
  useLiveBusiness(business.slug)
  const celebrate = justBooked && booking.status === 'confirmed'

  return (
    <div className="mx-auto w-full max-w-md px-4 pt-6 pb-16 sm:pt-12">
      {celebrate && (
        <motion.span
          initial={{ scale: 0.4, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ type: 'spring', stiffness: 320, damping: 20 }}
          className="mb-5 grid size-14 place-items-center rounded-full bg-primary text-primary-foreground"
        >
          <Check className="size-7" strokeWidth={3} aria-hidden />
        </motion.span>
      )}
      <h1 className="text-3xl font-bold">
        {celebrate ? 'You’re booked' : headings[booking.status]}
      </h1>
      {celebrate && (
        <p className="mt-2 text-muted-foreground">
          Save this page’s link. You can use it to move or cancel your booking.
        </p>
      )}

      <motion.div
        initial={celebrate ? { y: 24, opacity: 0 } : false}
        animate={{ y: 0, opacity: 1 }}
        transition={{ delay: 0.1, duration: 0.4, ease: [0.2, 0.8, 0.2, 1] }}
        className="mt-6"
      >
        <Ticket
          header={
            <p className={booking.status === 'cancelled' ? 'line-through opacity-70' : undefined}>
              <span className="block text-2xl font-bold">
                {formatTime(booking.startsAt, business.timeZone)}
              </span>
              <span className="font-medium">{formatDay(booking.startsAt, business.timeZone)}</span>
              <span className="block text-sm text-muted-foreground">
                {cityOf(business.timeZone)} time
              </span>
            </p>
          }
          footer={
            canChange && (
              <div className="grid grid-cols-2 gap-2">
                <Button
                  variant="outline"
                  onClick={() => {
                    setDialog('reschedule')
                  }}
                >
                  Reschedule
                </Button>
                <Button
                  variant="ghost"
                  className="text-danger"
                  onClick={() => {
                    setDialog('cancel')
                  }}
                >
                  Cancel booking
                </Button>
              </div>
            )
          }
        >
          <dl>
            <TicketRow
              label="Service"
              value={booking.serviceName}
              detail={`${formatDuration(booking.durationMin)}, ${formatPrice(booking.price, business.currency)}`}
            />
            <TicketRow label="With" value={booking.staffName} />
            <TicketRow label="Where" value={business.name} detail={business.address} />
            <TicketRow
              label="Booked for"
              value={booking.customer.name}
              detail={booking.customer.email}
            />
          </dl>
        </Ticket>
      </motion.div>

      {booking.status === 'confirmed' && (
        <p className="mt-4 text-sm text-muted-foreground">
          {canChange
            ? `You can make changes until ${
                business.cancellationNoticeHours > 0
                  ? `${business.cancellationNoticeHours} ${business.cancellationNoticeHours === 1 ? 'hour' : 'hours'} before it starts`
                  : 'it starts'
              }.`
            : `This booking can’t be changed online any more. Contact ${business.name}${business.phone ? ` on ${business.phone}` : ''}.`}
        </p>
      )}
      {booking.status !== 'confirmed' && (
        <Button className="mt-6" asChild>
          <Link to="/b/$slug" params={{ slug: business.slug }}>
            Book again
          </Link>
        </Button>
      )}

      <RescheduleSheet
        detail={detail}
        manageToken={manageToken}
        open={dialog === 'reschedule'}
        onOpenChange={(open) => {
          setDialog(open ? 'reschedule' : null)
        }}
      />
      <CancelDialog
        detail={detail}
        manageToken={manageToken}
        open={dialog === 'cancel'}
        onOpenChange={(open) => {
          setDialog(open ? 'cancel' : null)
        }}
      />
    </div>
  )
}
