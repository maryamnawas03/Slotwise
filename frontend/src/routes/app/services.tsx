import { useQuery } from '@tanstack/react-query'
import { createFileRoute } from '@tanstack/react-router'
import { ChevronRight, Plus, Tag } from 'lucide-react'
import { useState } from 'react'
import type { Service } from '@/api/contract'
import { queries } from '@/api/queries'
import { PageHeader } from '@/components/page-header'
import { Button } from '@/components/ui/button'
import { Sheet } from '@/components/ui/sheet'
import { Skeleton } from '@/components/ui/skeleton'
import { EmptyState, ErrorState } from '@/components/ui/states'
import { requireRole } from '@/features/auth/guards'
import { ServiceForm } from '@/features/services/service-form'
import { formatDuration, formatPrice } from '@/lib/format'

export const Route = createFileRoute('/app/services')({
  beforeLoad: ({ location }) => {
    requireRole(['owner'], location.href)
  },
  head: () => ({ meta: [{ title: 'Services' }] }),
  component: ServicesPage,
})

function ServicesPage() {
  const query = useQuery(queries.services())
  const business = useQuery(queries.business()).data
  const team = useQuery(queries.staff()).data
  // `null` means adding a new one. The sheet keeps its content while it closes.
  const [editing, setEditing] = useState<Service | null>(null)
  const [open, setOpen] = useState(false)

  function edit(service: Service | null) {
    setEditing(service)
    setOpen(true)
  }

  const addButton = (
    <Button
      onClick={() => {
        edit(null)
      }}
    >
      <Plus aria-hidden /> Add service
    </Button>
  )

  return (
    <div className="max-w-3xl">
      <PageHeader
        title="Services"
        description="What customers can book, how long it takes and what it costs."
        action={query.data && query.data.length > 0 && team && addButton}
      />
      {query.isError ? (
        <ErrorState error={query.error} onRetry={() => void query.refetch()} />
      ) : !query.data || !business || !team ? (
        <div className="grid gap-2" role="status">
          <span className="sr-only">Loading services</span>
          {Array.from({ length: 4 }, (_, index) => (
            <Skeleton key={index} className="h-18" />
          ))}
        </div>
      ) : query.data.length === 0 ? (
        <EmptyState
          icon={Tag}
          title="Add your first service"
          description="Pick an example or write your own. You can change it any time."
          action={addButton}
          className="rounded-xl border bg-surface"
        />
      ) : (
        <ul className="divide-y overflow-hidden rounded-lg border bg-surface">
          {query.data.map((service) => (
            <li key={service.id}>
              <button
                type="button"
                onClick={() => {
                  edit(service)
                }}
                className="flex w-full items-center gap-4 px-4 py-4 text-left -outline-offset-2 transition-colors hover:bg-sunken sm:px-5"
              >
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold">
                    <span className="sr-only">Edit </span>
                    {service.name}
                  </span>
                  <span className="block truncate text-sm text-muted-foreground">
                    {service.description}
                  </span>
                  {team.length > 0 &&
                    !team.some((member) => member.serviceIds.includes(service.id)) && (
                      <span className="mt-1 block text-sm text-danger">
                        Hidden from customers until someone on your team does it
                      </span>
                    )}
                </span>
                <span className="shrink-0 text-right">
                  <span className="block font-medium tabular-nums">
                    {formatPrice(service.price, business.currency)}
                  </span>
                  <span className="block text-sm text-muted-foreground">
                    {formatDuration(service.durationMin)}
                  </span>
                </span>
                <ChevronRight className="size-5 shrink-0 text-muted-foreground" aria-hidden />
              </button>
            </li>
          ))}
        </ul>
      )}
      {business && (
        <Sheet
          open={open}
          onOpenChange={setOpen}
          title={editing ? 'Edit service' : 'Add a service'}
        >
          <ServiceForm
            key={editing?.id ?? 'new'}
            service={editing}
            team={team ?? []}
            existingNames={(query.data ?? []).map(({ name }) => name)}
            business={business}
            onDone={() => {
              setOpen(false)
            }}
          />
        </Sheet>
      )}
    </div>
  )
}
