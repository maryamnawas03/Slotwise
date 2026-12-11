import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { createFileRoute, Link, useRouter } from '@tanstack/react-router'
import { CalendarDays, LayoutDashboard, UserRound } from 'lucide-react'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { errorMessage } from '@/api/client'
import { loginInputSchema, type LoginInput, type Role } from '@/api/contract'
import { api } from '@/api/endpoints'
import { setSession } from '@/api/session'
import { Button } from '@/components/ui/button'
import { Field } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Notice } from '@/components/ui/states'
import { AuthLayout } from '@/features/auth/auth-layout'
import { homeFor, redirectIfLoggedIn } from '@/features/auth/guards'
import { DEMO_PASSWORD, demoAccounts } from '@/mocks/demo-accounts'

export const Route = createFileRoute('/login')({
  // Only paths inside this app, so a crafted link can't send people elsewhere after login.
  validateSearch: z.object({
    redirect: z
      .string()
      .regex(/^\/(?![/\\])/)
      .optional()
      .catch(undefined),
  }),
  beforeLoad: redirectIfLoggedIn,
  head: () => ({ meta: [{ title: 'Log in to SlotWise' }] }),
  component: LoginPage,
})

const demoRoles: Record<Role, { label: string; icon: typeof UserRound }> = {
  owner: { label: 'Owner', icon: LayoutDashboard },
  staff: { label: 'Staff', icon: CalendarDays },
  customer: { label: 'Customer', icon: UserRound },
}

function LoginPage() {
  const { redirect: target } = Route.useSearch()
  const router = useRouter()
  const queryClient = useQueryClient()
  const form = useForm<LoginInput>({
    resolver: zodResolver(loginInputSchema),
    defaultValues: { email: '', password: '' },
  })
  const login = useMutation({
    mutationFn: api.auth.login,
    onSuccess: (session) => {
      queryClient.clear()
      setSession(session)
      router.history.push(target ?? homeFor(session.user.role))
    },
  })
  const { errors } = form.formState

  return (
    <AuthLayout
      title="Log in"
      footer={
        <>
          New to SlotWise?{' '}
          <Link to="/signup" className="font-semibold text-primary underline underline-offset-4">
            Create an account
          </Link>
        </>
      }
    >
      <form
        noValidate
        className="grid gap-5"
        onSubmit={(event) =>
          void form.handleSubmit((values) => {
            login.mutate(values)
          })(event)
        }
      >
        <Field label="Email" error={errors.email?.message}>
          {(control) => (
            <Input {...control} {...form.register('email')} type="email" autoComplete="email" />
          )}
        </Field>
        <Field label="Password" error={errors.password?.message}>
          {(control) => (
            <Input
              {...control}
              {...form.register('password')}
              type="password"
              autoComplete="current-password"
            />
          )}
        </Field>
        {login.isError && <Notice tone="danger">{errorMessage(login.error)}</Notice>}
        <Button type="submit" size="lg" pending={login.isPending}>
          Log in
        </Button>
      </form>

      {!import.meta.env.VITE_API_BASE_URL && (
        <section aria-labelledby="demo-heading" className="mt-7 border-t pt-5">
          <h2 id="demo-heading" className="text-sm font-medium">
            Or look around the demo salon as
          </h2>
          <div className="mt-3 grid grid-cols-3 gap-2">
            {demoAccounts.map((account) => {
              const { label, icon: Icon } = demoRoles[account.role]
              return (
                <Button
                  key={account.role}
                  variant="outline"
                  className="h-auto flex-col gap-1.5 py-3"
                  disabled={login.isPending}
                  onClick={() => {
                    login.mutate({ email: account.email, password: DEMO_PASSWORD })
                  }}
                >
                  <Icon aria-hidden className="text-primary" />
                  {label}
                </Button>
              )
            })}
          </div>
        </section>
      )}
    </AuthLayout>
  )
}
