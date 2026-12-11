import { useQuery } from '@tanstack/react-query'
import { createFileRoute, Link, redirect } from '@tanstack/react-router'
import { ChevronLeft, UserX } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { errorMessage } from '@/api/client'
import { queries, useRemoveStaff } from '@/api/queries'
import { PageHeader } from '@/components/page-header'
import { Button } from '@/components/ui/button'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { Sheet } from '@/components/ui/sheet'
import { Skeleton } from '@/components/ui/skeleton'
import { EmptyState, ErrorState } from '@/components/ui/states'
import { HoursForm } from '@/features/team/hours-form'
import { StaffForm } from '@/features/team/staff-form'
import { TimeOffSection } from '@/features/team/time-off'
import { cityOf } from '@/lib/format'

export const Route = createFileRoute('/app/team/$staffId')({
  beforeLoad: ({ context, params }) => {
    // Staff can open their own hours and nobody else's.
    if (context.user.role === 'staff' && context.user.staffId !== params.staffId) {
      throw redirect({ to: '/app/calendar' })
    }
  },
  head: () => ({ meta: [{ title: 'Hours and days off' }] }),
  component: StaffPage,
})

function StaffPage() {
  const { staffId } = Route.useParams()
  const { user } = Route.useRouteContext()
  const navigate = Route.useNavigate()
  const staff = useQuery(queries.staff())
  const services = useQuery(queries.services())
  const business = useQuery(queries.business()).data
  const remove = useRemoveStaff()
  const [dialog, setDialog] = useState<'edit' | 'remove' | null>(null)
  const isOwner = user.role === 'owner'
  const member = staff.data?.find(({ id }) => id === staffId)

  if (staff.isError) {
    return <ErrorState error={staff.error} onRetry={() => void staff.refetch()} />
  }
  if (!staff.data || !business || !services.data) {
    return (
      <div className="grid max-w-3xl gap-4" role="status">
        <span className="sr-only">Loading hours</span>
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-[28rem]" />
      </div>
    )
  }
  if (!member) {
    return (
      <EmptyState
        icon={UserX}
        title="This person isn’t on your team"
        description="They may have been removed."
        action={
          <Button asChild>
            <Link to="/app/team">Back to team</Link>
          </Button>
        }
      />
    )
  }

  const offered = services.data.filter(({ id }) => member.serviceIds.includes(id))

  return (
    <div className="max-w-3xl">
      {isOwner && (
        <Link
          to="/app/team"
          className="mb-2 -ml-1 inline-flex min-h-11 items-center gap-1 text-sm font-medium text-muted-foreground hover:text-foreground"
        >
          <ChevronLeft className="size-4" aria-hidden /> Team
        </Link>
      )}
      <PageHeader
        title={isOwner ? member.name : 'My hours'}
        description={
          isOwner
            ? [member.title, offered.map(({ name }) => name).join(', ')].filter(Boolean).join(' · ')
            : 'Customers can only book you inside these hours.'
        }
        action={
          isOwner && (
            <Button
              variant="outline"
              onClick={() => {
                setDialog('edit')
              }}
            >
              Edit profile
            </Button>
          )
        }
      />

      <section aria-labelledby="hours" className="rounded-xl border bg-surface p-5 sm:p-6">
        <h2 id="hours" className="font-semibold">
          Weekly hours
        </h2>
        <p className="mt-1 mb-3 text-sm text-muted-foreground">
          In {cityOf(business.timeZone)} time. Use two shifts to leave a lunch break.
        </p>
        <HoursForm member={member} />
      </section>

      <section aria-labelledby="days-off" className="mt-5 rounded-xl border bg-surface p-5 sm:p-6">
        <h2 id="days-off" className="mb-3 font-semibold">
          Days off
        </h2>
        <TimeOffSection member={member} timeZone={business.timeZone} />
      </section>

      {isOwner && (
        <>
          <Sheet
            open={dialog === 'edit'}
            onOpenChange={(open) => {
              setDialog(open ? 'edit' : null)
            }}
            title="Edit profile"
          >
            <StaffForm
              member={member}
              services={services.data}
              onSaved={() => {
                setDialog(null)
              }}
            />
            <Button
              variant="ghost"
              className="mt-3 w-full text-danger"
              onClick={() => {
                setDialog('remove')
              }}
            >
              Remove from team
            </Button>
          </Sheet>
          <ConfirmDialog
            open={dialog === 'remove'}
            onOpenChange={(open) => {
              setDialog(open ? 'remove' : null)
            }}
            title={`Remove ${member.name}?`}
            description="Their hours and days off are deleted. Past bookings stay in your records."
            confirmLabel="Remove from team"
            cancelLabel="Keep them"
            pending={remove.isPending}
            onConfirm={() => {
              remove.mutate(member.id, {
                onSuccess: () => {
                  toast.success(`${member.name} removed`)
                  void navigate({ to: '/app/team' })
                },
                onError: (error) => {
                  toast.error(errorMessage(error))
                  setDialog(null)
                },
              })
            }}
          />
        </>
      )}
    </div>
  )
}
