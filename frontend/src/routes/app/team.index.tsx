import { useQuery } from '@tanstack/react-query'
import { createFileRoute, Link } from '@tanstack/react-router'
import { ChevronRight, Plus, Users } from 'lucide-react'
import { useState } from 'react'
import type { Staff } from '@/api/contract'
import { queries } from '@/api/queries'
import { PageHeader } from '@/components/page-header'
import { Avatar } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import { Sheet } from '@/components/ui/sheet'
import { Skeleton } from '@/components/ui/skeleton'
import { EmptyState, ErrorState } from '@/components/ui/states'
import { addDays } from '@/domain/time'
import { requireRole } from '@/features/auth/guards'
import { StaffForm } from '@/features/team/staff-form'
import { formatDate } from '@/lib/format'

export const Route = createFileRoute('/app/team/')({
  beforeLoad: ({ location }) => {
    requireRole(['owner'], location.href)
  },
  head: () => ({ meta: [{ title: 'Team' }] }),
  component: TeamPage,
})

const MONDAY = '2026-01-05'

function workingDays(member: Staff) {
  const names = member.weeklyHours
    .filter(({ windows }) => windows.length > 0)
    .map(({ weekday }) => formatDate(addDays(MONDAY, weekday - 1), 'weekdayShort'))
  return names.length > 0 ? names.join(', ') : 'No working days set'
}

function TeamPage() {
  const staff = useQuery(queries.staff())
  const services = useQuery(queries.services())
  const navigate = Route.useNavigate()
  const [adding, setAdding] = useState(false)
  const error = staff.error ?? services.error

  const addButton = (
    <Button
      onClick={() => {
        setAdding(true)
      }}
    >
      <Plus aria-hidden /> Add person
    </Button>
  )

  return (
    <div className="max-w-3xl">
      <PageHeader
        title="Team"
        description="Who takes bookings, what they do and when they work."
        action={staff.data && staff.data.length > 0 && addButton}
      />
      {error ? (
        <ErrorState
          error={error}
          onRetry={() => {
            void staff.refetch()
            void services.refetch()
          }}
        />
      ) : !staff.data || !services.data ? (
        <div className="grid gap-2" role="status">
          <span className="sr-only">Loading team</span>
          {Array.from({ length: 3 }, (_, index) => (
            <Skeleton key={index} className="h-20" />
          ))}
        </div>
      ) : staff.data.length === 0 ? (
        <EmptyState
          icon={Users}
          title={services.data.length === 0 ? 'Add a service first' : 'Add the first person'}
          description={
            services.data.length === 0
              ? 'Each person is linked to the services they do, so you need at least one.'
              : 'If you work alone, add yourself. Customers book time with a person.'
          }
          action={
            services.data.length === 0 ? (
              <Button asChild>
                <Link to="/app/services">Go to services</Link>
              </Button>
            ) : (
              addButton
            )
          }
          className="rounded-xl border bg-surface"
        />
      ) : (
        <ul className="divide-y overflow-hidden rounded-lg border bg-surface">
          {staff.data.map((member, index) => (
            <li key={member.id}>
              <Link
                to="/app/team/$staffId"
                params={{ staffId: member.id }}
                className="flex items-center gap-4 px-4 py-4 -outline-offset-2 transition-colors hover:bg-sunken sm:px-5"
              >
                <Avatar name={member.name} tone={index} className="size-11" />
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold">{member.name}</span>
                  <span className="block text-sm text-muted-foreground">{member.title}</span>
                </span>
                <span className="hidden text-sm text-muted-foreground sm:block">
                  {workingDays(member)}
                </span>
                <ChevronRight className="size-5 shrink-0 text-muted-foreground" aria-hidden />
              </Link>
            </li>
          ))}
        </ul>
      )}
      <Sheet
        open={adding}
        onOpenChange={setAdding}
        title="Add a person"
        description="They start with Monday to Friday, 9 to 5. You can change that next."
      >
        <StaffForm
          member={null}
          services={services.data ?? []}
          onSaved={(member) =>
            void navigate({ to: '/app/team/$staffId', params: { staffId: member.id } })
          }
        />
      </Sheet>
    </div>
  )
}
