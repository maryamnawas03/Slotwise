import { useState } from 'react'
import { toast } from 'sonner'
import { errorMessage } from '@/api/client'
import type { BookingDetail, Slot } from '@/api/contract'
import { queries, useRescheduleBooking } from '@/api/queries'
import { Button } from '@/components/ui/button'
import { Sheet } from '@/components/ui/sheet'
import { Notice } from '@/components/ui/states'
import { formatDay, formatTime } from '@/lib/format'
import { SlotPicker } from '../booking/slot-picker'

export function RescheduleSheet({
  detail: { booking, business },
  manageToken,
  open,
  onOpenChange,
}: {
  detail: Pick<BookingDetail, 'booking' | 'business'>
  manageToken?: string | undefined
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const [slot, setSlot] = useState<Slot | null>(null)
  const reschedule = useRescheduleBooking(booking.id, manageToken)
  const { timeZone } = business
  const when = (instant: string) =>
    `${formatDay(instant, timeZone, 'short')}, ${formatTime(instant, timeZone)}`

  function close() {
    setSlot(null)
    reschedule.reset()
    onOpenChange(false)
  }

  return (
    <Sheet
      open={open}
      onOpenChange={(next) => {
        if (next) onOpenChange(true)
        else close()
      }}
      title="Pick a new time"
      description={`${booking.serviceName} with ${booking.staffName}, now ${when(booking.startsAt)}`}
    >
      <SlotPicker
        timeZone={timeZone}
        selected={slot?.startsAt}
        availability={(range) =>
          queries.bookingAvailability(
            booking.id,
            { staffId: booking.staffId, ...range },
            manageToken,
          )
        }
        onSelect={(next) => {
          reschedule.reset()
          setSlot(next)
        }}
      />
      <div className="sticky -bottom-6 -mx-6 mt-4 -mb-6 grid gap-3 border-t bg-surface px-6 py-4">
        {reschedule.isError && <Notice tone="danger">{errorMessage(reschedule.error)}</Notice>}
        <Button
          size="lg"
          disabled={!slot}
          pending={reschedule.isPending}
          onClick={() => {
            if (!slot) return
            reschedule.mutate(
              { startsAt: slot.startsAt, staffId: booking.staffId },
              {
                onSuccess: (moved) => {
                  toast.success(`Booking moved to ${when(moved.startsAt)}`)
                  close()
                },
                onError: () => {
                  setSlot(null)
                },
              },
            )
          }}
        >
          {slot ? `Move to ${when(slot.startsAt)}` : 'Choose a time'}
        </Button>
      </div>
    </Sheet>
  )
}
