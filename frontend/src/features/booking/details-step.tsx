import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'
import { errorMessage, isApiError } from '@/api/client'
import { customerDetailsSchema, type CustomerDetails, type Slot } from '@/api/contract'
import { useSession } from '@/api/session'
import { Button } from '@/components/ui/button'
import { Field } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Notice } from '@/components/ui/states'
import { formatDay, formatTime } from '@/lib/format'

interface DetailsStepProps {
  timeZone: string
  startsAt: string
  /** True once the chosen time has been booked by someone else. */
  isTaken: boolean
  alternatives: Slot[]
  pending: boolean
  error: unknown
  onPickAnother: (slot: Slot) => void
  onSeeAll: () => void
  onSubmit: (details: CustomerDetails) => void
}

export function DetailsStep({
  timeZone,
  startsAt,
  isTaken,
  alternatives,
  pending,
  error,
  onPickAnother,
  onSeeAll,
  onSubmit,
}: DetailsStepProps) {
  const user = useSession()?.user
  const form = useForm<CustomerDetails>({
    resolver: zodResolver(customerDetailsSchema),
    defaultValues: {
      name: user?.role === 'customer' ? user.name : '',
      email: user?.role === 'customer' ? user.email : '',
      phone: '',
    },
  })
  const { errors } = form.formState
  const otherError = error && !isApiError(error, 'slot-taken', 'slot-unavailable') ? error : null

  return (
    <div className="grid gap-6">
      {isTaken && (
        <Notice tone="warning" className="animate-in border border-accent p-5 fade-in">
          <p className="text-base font-semibold">
            Someone just booked {formatTime(startsAt, timeZone)}
          </p>
          <p className="mt-1 text-muted-foreground">
            {alternatives.length > 0
              ? 'These are the closest free times. Your details stay filled in.'
              : 'Nothing else is free around then. Pick another day.'}
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            {alternatives.map((slot) => (
              <Button
                key={slot.startsAt}
                size="md"
                onClick={() => {
                  onPickAnother(slot)
                }}
              >
                {formatDay(slot.startsAt, timeZone, 'short')}, {formatTime(slot.startsAt, timeZone)}
              </Button>
            ))}
            <Button variant="outline" onClick={onSeeAll}>
              See all times
            </Button>
          </div>
        </Notice>
      )}

      <form
        noValidate
        className="grid gap-5"
        onSubmit={(event) => void form.handleSubmit(onSubmit)(event)}
      >
        <Field label="Name" error={errors.name?.message}>
          {(control) => <Input {...control} {...form.register('name')} autoComplete="name" />}
        </Field>
        <div className="grid gap-5 sm:grid-cols-2">
          <Field label="Email" error={errors.email?.message}>
            {(control) => (
              <Input {...control} {...form.register('email')} type="email" autoComplete="email" />
            )}
          </Field>
          <Field label="Phone (optional)" error={errors.phone?.message}>
            {(control) => (
              <Input {...control} {...form.register('phone')} type="tel" autoComplete="tel" />
            )}
          </Field>
        </div>
        {otherError !== null && <Notice tone="danger">{errorMessage(otherError)}</Notice>}
        <Button
          type="submit"
          size="lg"
          pending={pending}
          disabled={isTaken}
          className="sm:justify-self-start"
        >
          Confirm booking
        </Button>
      </form>
    </div>
  )
}
