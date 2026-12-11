import { useState } from 'react'
import { toast } from 'sonner'
import { errorMessage } from '@/api/client'
import type { Booking, Business } from '@/api/contract'
import { useSetAttendance } from '@/api/queries'
import { Button } from '@/components/ui/button'
import { Segmented } from '@/components/ui/segmented'
import { Sheet } from '@/components/ui/sheet'
import { formatDay, formatDuration, formatPrice, formatTime } from '@/lib/format'
import { CancelDialog } from '../manage/cancel-dialog'
import { RescheduleSheet } from '../manage/reschedule-sheet'

export function BookingSheet({
  booking,
  business,
  now,
  open,
  onClose,
}: {
  booking: Booking
  business: Business
  now: number
  open: boolean
  onClose: () => void
}) {
  const attendance = useSetAttendance()
  const [dialog, setDialog] = useState<'reschedule' | 'cancel' | null>(null)
  const hasStarted = Date.parse(booking.startsAt) <= now
  const { customer } = booking
  // Show the choice at once instead of waiting for the calendar to refetch.
  const status = attendance.data?.status ?? booking.status

  const rows = [
    ['Service', `${booking.serviceName}, ${formatDuration(booking.durationMin)}`],
    ['With', booking.staffName],
    ['Price', formatPrice(booking.price, business.currency)],
  ] as const

  return (
    <>
      <Sheet
        open={open && dialog === null}
        onOpenChange={(next) => {
          if (!next) onClose()
        }}
        title={customer.name}
        description={`${formatDay(booking.startsAt, business.timeZone)}, ${formatTime(booking.startsAt, business.timeZone)} to ${formatTime(booking.endsAt, business.timeZone)}`}
      >
        <dl className="divide-y border-y">
          {rows.map(([label, value]) => (
            <div key={label} className="flex justify-between gap-4 py-3 text-sm">
              <dt className="text-muted-foreground">{label}</dt>
              <dd className="text-right font-medium">{value}</dd>
            </div>
          ))}
          <div className="flex justify-between gap-4 py-1 text-sm">
            <dt className="py-2 text-muted-foreground">Contact</dt>
            <dd className="min-w-0 text-right font-medium">
              {customer.phone && (
                <a
                  href={`tel:${customer.phone}`}
                  className="block py-2 text-primary underline-offset-4 hover:underline"
                >
                  {customer.phone}
                </a>
              )}
              <a
                href={`mailto:${customer.email}`}
                className="block truncate py-2 text-primary underline-offset-4 hover:underline"
              >
                {customer.email}
              </a>
            </dd>
          </div>
        </dl>

        {hasStarted ? (
          <div className="mt-6">
            <h3 className="mb-2 text-sm font-medium">Did they come?</h3>
            <Segmented
              label="Attendance"
              className="flex"
              value={status}
              onChange={(next) => {
                if (next !== 'completed' && next !== 'no_show') return
                attendance.mutate(
                  { id: booking.id, status: next },
                  {
                    onError: (error) => {
                      toast.error(errorMessage(error))
                    },
                  },
                )
              }}
              options={[
                { value: 'completed', label: 'Attended' },
                { value: 'no_show', label: 'No-show' },
              ]}
            />
          </div>
        ) : (
          <div className="mt-6 grid gap-2">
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
        )}
      </Sheet>

      <RescheduleSheet
        detail={{ booking, business }}
        open={open && dialog === 'reschedule'}
        onOpenChange={(next) => {
          if (next) return
          setDialog(null)
          onClose()
        }}
      />
      <CancelDialog
        detail={{ booking, business }}
        open={open && dialog === 'cancel'}
        onOpenChange={(next) => {
          if (!next) setDialog(null)
        }}
        onCancelled={onClose}
      />
    </>
  )
}
