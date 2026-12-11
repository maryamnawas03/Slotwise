import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { createFileRoute, Link, useNavigate } from '@tanstack/react-router'
import { useForm, type Resolver } from 'react-hook-form'
import { errorMessage } from '@/api/client'
import { signupInputSchema, type SignupInput } from '@/api/contract'
import { api } from '@/api/endpoints'
import { setSession } from '@/api/session'
import { Button } from '@/components/ui/button'
import { Field } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { NativeSelect } from '@/components/ui/native-select'
import { Segmented } from '@/components/ui/segmented'
import { Notice } from '@/components/ui/states'
import { AuthLayout } from '@/features/auth/auth-layout'
import { homeFor, redirectIfLoggedIn } from '@/features/auth/guards'
import { deviceTimeZone, timeZoneOptions } from '@/lib/format'

export const Route = createFileRoute('/signup')({
  beforeLoad: redirectIfLoggedIn,
  head: () => ({ meta: [{ title: 'Create a SlotWise account' }] }),
  component: SignupPage,
})

interface SignupForm {
  role: 'owner' | 'customer'
  name: string
  email: string
  password: string
  businessName: string
  timeZone: string
}

function SignupPage() {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const form = useForm<SignupForm, unknown, SignupInput>({
    // Fields of the other account type stay in the form and are dropped by the schema.
    resolver: zodResolver(signupInputSchema) as unknown as Resolver<
      SignupForm,
      unknown,
      SignupInput
    >,
    defaultValues: {
      role: 'owner',
      name: '',
      email: '',
      password: '',
      businessName: '',
      timeZone: deviceTimeZone(),
    },
  })
  const signup = useMutation({
    mutationFn: api.auth.signup,
    onSuccess: (session) => {
      queryClient.clear()
      setSession(session)
      void navigate({ to: homeFor(session.user.role) })
    },
  })
  const { errors } = form.formState
  // eslint-disable-next-line react-hooks/incompatible-library -- watch() is only read here
  const role = form.watch('role')

  return (
    <AuthLayout
      title="Create your account"
      footer={
        <>
          Already have one?{' '}
          <Link to="/login" className="font-semibold text-primary underline underline-offset-4">
            Log in
          </Link>
        </>
      }
    >
      <form
        noValidate
        className="grid gap-5"
        onSubmit={(event) =>
          void form.handleSubmit((values) => {
            signup.mutate(values)
          })(event)
        }
      >
        <Segmented
          label="Account type"
          value={role}
          onChange={(value) => {
            form.setValue('role', value)
          }}
          options={[
            { value: 'owner', label: 'I run a business' },
            { value: 'customer', label: 'I’m a customer' },
          ]}
        />
        {role === 'owner' && (
          <>
            <Field label="Business name" error={errors.businessName?.message}>
              {(control) => (
                <Input
                  {...control}
                  {...form.register('businessName')}
                  autoComplete="organization"
                />
              )}
            </Field>
            <Field
              label="Time zone"
              hint="Your opening hours and bookings use this zone."
              error={errors.timeZone?.message}
            >
              {(control) => (
                <NativeSelect {...control} {...form.register('timeZone')}>
                  {timeZoneOptions(deviceTimeZone()).map((zone) => (
                    <option key={zone} value={zone}>
                      {zone.replaceAll('_', ' ')}
                    </option>
                  ))}
                </NativeSelect>
              )}
            </Field>
          </>
        )}
        <Field label="Your name" error={errors.name?.message}>
          {(control) => <Input {...control} {...form.register('name')} autoComplete="name" />}
        </Field>
        <Field label="Email" error={errors.email?.message}>
          {(control) => (
            <Input {...control} {...form.register('email')} type="email" autoComplete="email" />
          )}
        </Field>
        <Field
          label="Password"
          hint="At least 8 characters. This is a prototype, so don’t reuse a real one."
          error={errors.password?.message}
        >
          {(control) => (
            <Input
              {...control}
              {...form.register('password')}
              type="password"
              autoComplete="new-password"
            />
          )}
        </Field>
        {signup.isError && <Notice tone="danger">{errorMessage(signup.error)}</Notice>}
        <Button type="submit" size="lg" pending={signup.isPending}>
          Create account
        </Button>
      </form>
    </AuthLayout>
  )
}
