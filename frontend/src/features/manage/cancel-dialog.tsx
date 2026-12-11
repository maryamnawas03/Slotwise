import { toast } from 'sonner'
import { errorMessage } from '@/api/client'
import type { BookingDetail } from '@/api/contract'
import { useCancelBooking } from '@/api/queries'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { formatDay, formatTime } from '@/lib/format'

export function CancelDialog({
  detail: { booking, business },
  manageToken,
  open,
  onOpenChange,
  onCancelled,
}: {
  detail: Pick<BookingDetail, 'booking' | 'business'>
  manageToken?: string | undefined
  open: boolean
  onOpenChange: (open: boolean) => void
  onCancelled?: () => void
}) {
  const cancel = useCancelBooking(manageToken)
  return (
    <ConfirmDialog
      open={open}
      onOpenChange={onOpenChange}
      title="Cancel this booking?"
      description={`${booking.serviceName} with ${booking.staffName} on ${formatDay(
        booking.startsAt,
        business.timeZone,
      )} at ${formatTime(booking.startsAt, business.timeZone)}. The time opens up for someone else right away.`}
      confirmLabel="Cancel booking"
      cancelLabel="Keep booking"
      pending={cancel.isPending}
      onConfirm={() => {
        cancel.mutate(booking.id, {
          onSuccess: () => {
            toast.success('Booking cancelled')
            onOpenChange(false)
            onCancelled?.()
          },
          onError: (error) => {
            toast.error(errorMessage(error))
            onOpenChange(false)
          },
        })
      }}
    />
  )
}
