import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'
import { toast } from 'sonner'
import { errorMessage } from '@/api/client'
import { staffInputSchema, type Service, type Staff, type StaffInput } from '@/api/contract'
import { useSaveStaff } from '@/api/queries'
import { Button } from '@/components/ui/button'
import { CheckList } from '@/components/ui/check-list'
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
      <CheckList
        label="Services they do"
        error={errors.serviceIds?.message}
        options={services}
        field={form.register('serviceIds')}
      />
      {save.isError && <Notice tone="danger">{errorMessage(save.error)}</Notice>}
      <Button type="submit" size="lg" pending={save.isPending}>
        {member ? 'Save changes' : 'Add person'}
      </Button>
    </form>
  )
}
