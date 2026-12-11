import { zodResolver } from '@hookform/resolvers/zod'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { toast } from 'sonner'
import { errorMessage } from '@/api/client'
import {
  serviceInputSchema,
  type Business,
  type Service,
  type ServiceInput,
  type Staff,
} from '@/api/contract'
import { useRemoveService, useSaveService } from '@/api/queries'
import { Button } from '@/components/ui/button'
import { CheckList } from '@/components/ui/check-list'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { Field } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Notice } from '@/components/ui/states'
import { ExamplePicker } from './example-picker'

export function ServiceForm({
  service,
  team,
  existingNames,
  business,
  onDone,
}: {
  service: Service | null
  team: Staff[]
  existingNames: string[]
  business: Pick<Business, 'id' | 'currency'>
  onDone: () => void
}) {
  const save = useSaveService(service?.id)
  const remove = useRemoveService()
  const [confirming, setConfirming] = useState(false)
  const form = useForm<ServiceInput>({
    resolver: zodResolver(serviceInputSchema),
    // A new service starts without a price, so nobody publishes a free one by accident.
    defaultValues: service
      ? {
          ...service,
          staffIds: team
            .filter(({ serviceIds }) => serviceIds.includes(service.id))
            .map((member) => member.id),
        }
      : { name: '', description: '', durationMin: 30, staffIds: team.map(({ id }) => id) },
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
              toast.success(service ? `${saved.name} updated` : `${saved.name} added`)
              onDone()
            },
          })
        })(event)
      }
    >
      {!service && (
        <ExamplePicker
          businessId={business.id}
          existingNames={existingNames}
          onPick={({ name, description, durationMin }) => {
            form.setValue('name', name)
            form.setValue('description', description)
            form.setValue('durationMin', durationMin)
            form.clearErrors()
            form.setFocus('price')
          }}
        />
      )}
      <Field label="Name" error={errors.name?.message}>
        {(control) => <Input {...control} {...form.register('name')} />}
      </Field>
      <Field
        label="Description (optional)"
        hint="One line customers see when choosing."
        error={errors.description?.message}
      >
        {(control) => <Input {...control} {...form.register('description')} />}
      </Field>
      <div className="grid grid-cols-2 gap-4">
        <Field label="Length in minutes" error={errors.durationMin?.message}>
          {(control) => (
            <Input
              {...control}
              {...form.register('durationMin', { valueAsNumber: true })}
              type="number"
              inputMode="numeric"
              min={5}
              step={5}
            />
          )}
        </Field>
        <Field label={`Price in ${business.currency}`} error={errors.price?.message}>
          {(control) => (
            <Input
              {...control}
              {...form.register('price', { valueAsNumber: true })}
              type="number"
              inputMode="decimal"
              min={0}
              step="any"
            />
          )}
        </Field>
      </div>
      {team.length > 0 && (
        <CheckList
          label="Who does it"
          hint="Customers only see services that someone does."
          options={team}
          field={form.register('staffIds')}
        />
      )}
      {save.isError && <Notice tone="danger">{errorMessage(save.error)}</Notice>}
      <Button type="submit" size="lg" pending={save.isPending}>
        {service ? 'Save changes' : 'Add service'}
      </Button>

      {service && (
        <>
          <Button
            variant="ghost"
            className="text-danger"
            onClick={() => {
              setConfirming(true)
            }}
          >
            Remove service
          </Button>
          <ConfirmDialog
            open={confirming}
            onOpenChange={setConfirming}
            title={`Remove ${service.name}?`}
            description="Customers can’t book it any more. Bookings already made stay on the calendar."
            confirmLabel="Remove service"
            cancelLabel="Keep it"
            pending={remove.isPending}
            onConfirm={() => {
              remove.mutate(service.id, {
                onSuccess: () => {
                  toast.success(`${service.name} removed`)
                  onDone()
                },
                onError: (error) => {
                  toast.error(errorMessage(error))
                  setConfirming(false)
                },
              })
            }}
          />
        </>
      )}
    </form>
  )
}
