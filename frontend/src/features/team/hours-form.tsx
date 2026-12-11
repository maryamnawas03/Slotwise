import { zodResolver } from '@hookform/resolvers/zod'
import { Plus, X } from 'lucide-react'
import { useFieldArray, useForm, type FieldErrors, type UseFormReturn } from 'react-hook-form'
import { toast } from 'sonner'
import { z } from 'zod'
import { errorMessage } from '@/api/client'
import { weeklyHoursSchema, type Staff } from '@/api/contract'
import { useSetHours } from '@/api/queries'
import { Button } from '@/components/ui/button'
import { fieldClasses } from '@/components/ui/input'
import { Notice } from '@/components/ui/states'
import { Switch } from '@/components/ui/switch'
import { addDays, minutesToTime, timeToMinutes } from '@/domain/time'
import { formatDate } from '@/lib/format'
import { cn } from '@/lib/utils'

const formSchema = z.object({ days: weeklyHoursSchema })
type HoursValues = z.infer<typeof formSchema>

const MONDAY = '2026-01-05'
const weekdayName = (index: number) => formatDate(addDays(MONDAY, index), 'weekdayLong')

export function HoursForm({ member }: { member: Staff }) {
  const save = useSetHours(member.id)
  const form = useForm<HoursValues>({
    resolver: zodResolver(formSchema),
    values: { days: member.weeklyHours },
    resetOptions: { keepDirtyValues: true },
  })
  const { errors, isDirty } = form.formState

  return (
    <form
      noValidate
      onSubmit={(event) =>
        void form.handleSubmit(({ days }) => {
          save.mutate(days, {
            onSuccess: (saved) => {
              form.reset({ days: saved.weeklyHours })
              toast.success('Weekly hours saved')
            },
          })
        })(event)
      }
    >
      <ul className="divide-y">
        {member.weeklyHours.map((day, index) => (
          <DayRow key={day.weekday} index={index} form={form} errors={errors} />
        ))}
      </ul>
      {save.isError && (
        <Notice tone="danger" className="mt-4">
          {errorMessage(save.error)}
        </Notice>
      )}
      <div className="mt-4 flex items-center gap-4">
        <Button type="submit" disabled={!isDirty} pending={save.isPending}>
          Save hours
        </Button>
        <p className="text-sm text-muted-foreground">Bookings already made don’t move.</p>
      </div>
    </form>
  )
}

function DayRow({
  index,
  form,
  errors,
}: {
  index: number
  form: UseFormReturn<HoursValues>
  errors: FieldErrors<HoursValues>
}) {
  const { fields, append, remove, replace } = useFieldArray({
    control: form.control,
    name: `days.${index}.windows`,
  })
  const name = weekdayName(index)
  const isOpen = fields.length > 0

  function addShift() {
    const lastEnd = timeToMinutes(form.getValues(`days.${index}.windows.${fields.length - 1}.end`))
    const start = Math.min(lastEnd + 60, 22 * 60)
    append({ start: minutesToTime(start), end: minutesToTime(Math.min(start + 180, 23 * 60 + 45)) })
  }

  return (
    <li className="grid gap-x-6 gap-y-2 py-3 max-sm:grid-cols-[minmax(0,1fr)] sm:grid-cols-[12rem_1fr]">
      <div className="flex h-11 items-center gap-3">
        <Switch
          aria-label={`Works on ${name}`}
          checked={isOpen}
          onCheckedChange={(checked) => {
            replace(checked ? [{ start: '09:00', end: '17:00' }] : [])
          }}
        />
        <span className={cn('font-medium', !isOpen && 'text-muted-foreground')}>{name}</span>
        {isOpen && fields.length < 3 && (
          <Button
            variant="ghost"
            size="icon"
            className="ml-auto"
            aria-label={`Add another shift on ${name}`}
            title="Add another shift"
            onClick={addShift}
          >
            <Plus aria-hidden />
          </Button>
        )}
      </div>
      {isOpen ? (
        <div className="grid grid-cols-[minmax(0,1fr)] gap-2">
          {fields.map((field, shift) => {
            const error = errors.days?.[index]?.windows?.[shift]?.end?.message
            const errorId = `hours-${index}-${shift}-error`
            const inputProps = {
              type: 'time',
              step: 900,
              'aria-invalid': error ? true : undefined,
              'aria-describedby': error ? errorId : undefined,
              className: cn(
                fieldClasses,
                'w-auto min-w-0 flex-1 sm:flex-none',
                // Phones open the picker on tap, so the icon would only take up room.
                'max-sm:[&::-webkit-calendar-picker-indicator]:hidden',
              ),
            } as const
            return (
              <div key={field.id}>
                <div className="flex items-center gap-2">
                  <input
                    {...inputProps}
                    {...form.register(`days.${index}.windows.${shift}.start`)}
                    aria-label={`${name}, shift ${shift + 1} starts`}
                  />
                  <span className="text-sm text-muted-foreground">to</span>
                  <input
                    {...inputProps}
                    {...form.register(`days.${index}.windows.${shift}.end`)}
                    aria-label={`${name}, shift ${shift + 1} ends`}
                  />
                  {fields.length > 1 && (
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label={`Remove shift ${shift + 1} on ${name}`}
                      title="Remove shift"
                      onClick={() => {
                        remove(shift)
                      }}
                    >
                      <X aria-hidden />
                    </Button>
                  )}
                </div>
                {error && (
                  <p id={errorId} role="alert" className="mt-1 text-sm text-danger">
                    {error}
                  </p>
                )}
              </div>
            )
          })}
        </div>
      ) : (
        <p className="flex h-11 items-center text-sm text-muted-foreground max-sm:hidden">
          Not working
        </p>
      )}
    </li>
  )
}
