import { zodResolver } from '@hookform/resolvers/zod'
import { useQuery } from '@tanstack/react-query'
import { createFileRoute } from '@tanstack/react-router'
import { useForm } from 'react-hook-form'
import { toast } from 'sonner'
import { errorMessage } from '@/api/client'
import { businessInputSchema, type Business, type BusinessInput } from '@/api/contract'
import { queries, useUpdateBusiness } from '@/api/queries'
import { PageHeader } from '@/components/page-header'
import { Button } from '@/components/ui/button'
import { Field } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { NativeSelect } from '@/components/ui/native-select'
import { Skeleton } from '@/components/ui/skeleton'
import { ErrorState, Notice } from '@/components/ui/states'
import { requireRole } from '@/features/auth/guards'
import { timeZoneOptions } from '@/lib/format'

export const Route = createFileRoute('/app/settings')({
  beforeLoad: ({ location }) => {
    requireRole(['owner'], location.href)
  },
  head: () => ({ meta: [{ title: 'Settings' }] }),
  component: SettingsPage,
})

const noticeOptions = [
  [0, 'Any time before it starts'],
  [1, '1 hour before'],
  [3, '3 hours before'],
  [12, '12 hours before'],
  [24, '1 day before'],
  [48, '2 days before'],
] as const

function SettingsPage() {
  const query = useQuery(queries.business())
  return (
    <div className="max-w-2xl">
      <PageHeader title="Settings" description="How your business appears on its booking page." />
      {query.data ? (
        <SettingsForm business={query.data} />
      ) : query.isError ? (
        <ErrorState error={query.error} onRetry={() => void query.refetch()} />
      ) : (
        <Skeleton className="h-[34rem] rounded-xl" />
      )}
    </div>
  )
}

function SettingsForm({ business }: { business: Business }) {
  const update = useUpdateBusiness()
  const form = useForm<BusinessInput>({
    resolver: zodResolver(businessInputSchema),
    defaultValues: business,
  })
  const { errors, isDirty } = form.formState

  return (
    <form
      noValidate
      className="grid gap-5 rounded-xl border bg-surface p-5 sm:grid-cols-2 sm:p-6"
      onSubmit={(event) =>
        void form.handleSubmit((values) => {
          update.mutate(values, {
            onSuccess: (saved) => {
              form.reset(saved)
              toast.success('Settings saved')
            },
          })
        })(event)
      }
    >
      <Field label="Business name" error={errors.name?.message} className="sm:col-span-2">
        {(control) => <Input {...control} {...form.register('name')} />}
      </Field>
      <Field label="Tagline (optional)" error={errors.tagline?.message} className="sm:col-span-2">
        {(control) => <Input {...control} {...form.register('tagline')} />}
      </Field>
      <Field label="Address (optional)" error={errors.address?.message}>
        {(control) => <Input {...control} {...form.register('address')} />}
      </Field>
      <Field label="Phone (optional)" error={errors.phone?.message}>
        {(control) => <Input {...control} {...form.register('phone')} type="tel" />}
      </Field>
      <Field
        label="Time zone"
        hint="Opening hours follow this zone. Existing bookings keep their moment in time."
        error={errors.timeZone?.message}
      >
        {(control) => (
          <NativeSelect {...control} {...form.register('timeZone')}>
            {timeZoneOptions(business.timeZone).map((zone) => (
              <option key={zone} value={zone}>
                {zone.replaceAll('_', ' ')}
              </option>
            ))}
          </NativeSelect>
        )}
      </Field>
      <Field label="Currency" error={errors.currency?.message}>
        {(control) => (
          <NativeSelect {...control} {...form.register('currency')}>
            {Intl.supportedValuesOf('currency').map((code) => (
              <option key={code}>{code}</option>
            ))}
          </NativeSelect>
        )}
      </Field>
      <Field
        label="Customers can change a booking until"
        error={errors.cancellationNoticeHours?.message}
        className="sm:col-span-2"
      >
        {(control) => (
          <NativeSelect
            {...control}
            {...form.register('cancellationNoticeHours', { valueAsNumber: true })}
          >
            {noticeOptions.map(([hours, label]) => (
              <option key={hours} value={hours}>
                {label}
              </option>
            ))}
          </NativeSelect>
        )}
      </Field>
      <div className="grid gap-4 sm:col-span-2">
        {update.isError && <Notice tone="danger">{errorMessage(update.error)}</Notice>}
        <Button type="submit" disabled={!isDirty} pending={update.isPending} className="sm:w-fit">
          Save settings
        </Button>
      </div>
    </form>
  )
}
