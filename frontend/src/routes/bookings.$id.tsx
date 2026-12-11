import { useQuery } from '@tanstack/react-query'
import { createFileRoute } from '@tanstack/react-router'
import { SearchX } from 'lucide-react'
import { z } from 'zod'
import { isApiError } from '@/api/client'
import { queries } from '@/api/queries'
import { SiteHeader } from '@/components/site-header'
import { Skeleton } from '@/components/ui/skeleton'
import { EmptyState, ErrorState } from '@/components/ui/states'
import { ManagePage } from '@/features/manage/manage-page'

export const Route = createFileRoute('/bookings/$id')({
  validateSearch: z.object({
    token: z.string().optional().catch(undefined),
    booked: z.boolean().optional().catch(undefined),
  }),
  head: () => ({ meta: [{ title: 'Your booking' }] }),
  component: ManageRoute,
})

function ManageRoute() {
  const { id } = Route.useParams()
  const { token, booked = false } = Route.useSearch()
  const query = useQuery(queries.booking(id, token))
  return (
    <>
      <SiteHeader />
      <main>
        {query.data ? (
          <ManagePage detail={query.data} manageToken={token} justBooked={booked} />
        ) : query.isError ? (
          isApiError(query.error, 'not-found') ? (
            <EmptyState
              icon={SearchX}
              title="We couldn’t find that booking"
              description="Open the full link from when you booked, or log in to the account you booked with."
            />
          ) : (
            <ErrorState error={query.error} onRetry={() => void query.refetch()} />
          )
        ) : (
          <div className="mx-auto grid max-w-md gap-4 px-4 pt-12" role="status">
            <span className="sr-only">Loading your booking</span>
            <Skeleton className="h-9 w-56" />
            <Skeleton className="h-96 rounded-xl" />
          </div>
        )}
      </main>
    </>
  )
}
