import { zodResolver } from '@hookform/resolvers/zod'
import { useQuery } from '@tanstack/react-query'
import { X } from 'lucide-react'
import { useForm } from 'react-hook-form'
import { toast } from 'sonner'
import { errorMessage } from '@/api/client'
import { timeOffInputSchema, type Staff, type TimeOff, type TimeOffInput } from '@/api/contract'
import { queries, useAddTimeOff, useRemoveTimeOff } from '@/api/queries'
import { Button } from '@/components/ui/button'
import { Field } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Notice } from '@/components/ui/states'
import { toLocalDate } from '@/domain/time'
import { formatDate, formatDateRange } from '@/lib/format'
import { useNow } from '@/lib/use-now'

const empty: TimeOffInput = { from: '', to: '', reason: '' }

export function TimeOffSection({ member, timeZone }: { member: Staff; timeZone: string }) {
  const now = useNow()
  const entries = (useQuery(queries.timeOff()).data ?? [])
    .filter((entry) => entry.staffId === member.id && Date.parse(entry.endsAt) > now)
    .toSorted((a, b) => a.startsAt.localeCompare(b.startsAt))
  const add = useAddTimeOff(member.id)
  const remove = useRemoveTimeOff()
  const today = toLocalDate(now, timeZone)
  const form = useForm<TimeOffInput>({
    resolver: zodResolver(timeOffInputSchema),
    defaultValues: empty,
  })
  const { errors } = form.formState

  return (
    <div>
      {entries.length > 0 ? (
        <ul className="divide-y border-b">
          {entries.map((entry) => {
            const label = describe(entry, timeZone)
            return (
              <li key={entry.id} className="flex min-h-14 items-center justify-between gap-4">
                <p>
                  <span className="font-medium">{label}</span>
                  {entry.reason && (
                    <span className="ml-2 text-sm text-muted-foreground">{entry.reason}</span>
                  )}
                </p>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={`Remove day off, ${label}`}
                  disabled={remove.isPending}
                  onClick={() => {
                    remove.mutate(entry.id, {
                      onSuccess: () => {
                        toast.success(`${label} is open for bookings again`)
                      },
                      onError: (error) => {
                        toast.error(errorMessage(error))
                      },
                    })
                  }}
                >
                  <X aria-hidden />
                </Button>
              </li>
            )
          })}
        </ul>
      ) : (
        <p className="text-sm text-muted-foreground">No days off planned.</p>
      )}

      <form
        noValidate
        className="mt-5 grid grid-cols-2 items-start gap-4 sm:grid-cols-[10rem_10rem_1fr]"
        onSubmit={(event) =>
          void form.handleSubmit((values) => {
            add.mutate(values, {
              onSuccess: (entry) => {
                form.reset(empty)
                toast.success(`${describe(entry, timeZone)} blocked off`)
              },
            })
          })(event)
        }
      >
        <Field label="First day" error={errors.from?.message}>
          {(control) => (
            <Input
              {...control}
              {...form.register('from', {
                onChange: (event: { target: HTMLInputElement }) => {
                  // Most days off are a single day.
                  if (!form.getValues('to')) form.setValue('to', event.target.value)
                },
              })}
              type="date"
              min={today}
            />
          )}
        </Field>
        <Field label="Last day" error={errors.to?.message}>
          {(control) => <Input {...control} {...form.register('to')} type="date" min={today} />}
        </Field>
        <Field
          label="Reason (optional)"
          error={errors.reason?.message}
          className="col-span-2 sm:col-span-1"
        >
          {(control) => <Input {...control} {...form.register('reason')} />}
        </Field>
        <div className="col-span-full grid gap-4">
          {add.isError && <Notice tone="danger">{errorMessage(add.error)}</Notice>}
          <Button type="submit" variant="outline" pending={add.isPending} className="sm:w-fit">
            Add days off
          </Button>
        </div>
      </form>
    </div>
  )
}

function describe(entry: TimeOff, timeZone: string) {
  const from = toLocalDate(entry.startsAt, timeZone)
  const to = toLocalDate(Date.parse(entry.endsAt) - 1, timeZone)
  return from === to ? formatDate(from, 'short') : formatDateRange(from, to)
}
