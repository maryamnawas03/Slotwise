import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'
import { toast } from 'sonner'
import { errorMessage } from '@/api/client'
import { staffInputSchema, type Service, type Staff, type StaffInput } from '@/api/contract'
import { useSaveStaff } from '@/api/queries'
import { Button } from '@/components/ui/button'
import { Field } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Notice } from '@/components/ui/states'

export function StaffForm({
  member,
  services,
  onSaved,
}: {
  member: Staff | null
  services: Service[]
  onSaved: (member: Staff) => void
}) {
  const save = useSaveStaff(member?.id)
  const form = useForm<StaffInput>({
    resolver: zodResolver(staffInputSchema),
    defaultValues: {
      name: member?.name ?? '',
      title: member?.title ?? '',
      serviceIds: member?.serviceIds ?? services.map(({ id }) => id),
    },
  })
  const { errors } = form.formState

  return (
    <form
      noValidate
      className="grid gap-5"
      onSubmit={(event) =>
        void form.handleSubmit((values) => {
          save.mutate(values, {
            onSuccess: (saved) => {
              toast.success(member ? `${saved.name} updated` : `${saved.name} added`)
              onSaved(saved)
            },
          })
        })(event)
      }
    >
      <Field label="Name" error={errors.name?.message}>
        {(control) => <Input {...control} {...form.register('name')} autoComplete="off" />}
      </Field>
      <Field
        label="Job title (optional)"
        hint="Shown to customers, e.g. Senior stylist."
        error={errors.title?.message}
      >
        {(control) => <Input {...control} {...form.register('title')} autoComplete="off" />}
      </Field>
      <fieldset aria-describedby={errors.serviceIds ? 'services-error' : undefined}>
        <legend className="text-sm font-medium">Services they do</legend>
        <div className="mt-2 divide-y rounded-md border">
          {services.map((service) => (
            <label
              key={service.id}
              className="flex min-h-11 cursor-pointer items-center gap-3 px-3 text-sm transition-colors hover:bg-sunken"
            >
              <input
                type="checkbox"
                value={service.id}
                {...form.register('serviceIds')}
                className="size-4 accent-primary"
              />
              {service.name}
            </label>
          ))}
        </div>
        {errors.serviceIds && (
          <p id="services-error" role="alert" className="mt-1.5 text-sm text-danger">
            {errors.serviceIds.message}
          </p>
        )}
      </fieldset>
      {save.isError && <Notice tone="danger">{errorMessage(save.error)}</Notice>}
      <Button type="submit" size="lg" pending={save.isPending}>
        {member ? 'Save changes' : 'Add person'}
      </Button>
    </form>
  )
}
