import { createFileRoute } from '@tanstack/react-router'
import { useSuspenseQuery } from '@tanstack/react-query'
import { SearchX } from 'lucide-react'
import { z } from 'zod'
import { isApiError } from '@/api/client'
import { queries } from '@/api/queries'
import { SiteHeader } from '@/components/site-header'
import { Skeleton } from '@/components/ui/skeleton'
import { EmptyState, ErrorState } from '@/components/ui/states'
import { BookingPage } from '@/features/booking/booking-page'

const searchSchema = z.object({
  service: z.string().optional().catch(undefined),
  staff: z.string().optional().catch(undefined),
  slot: z.iso.datetime().optional().catch(undefined),
})

export const Route = createFileRoute('/b/$slug')({
  validateSearch: searchSchema,
  loader: ({ context, params }) =>
    context.queryClient.ensureQueryData(queries.publicBusiness(params.slug)),
  head: ({ loaderData }) => ({
    meta: [{ title: loaderData ? `Book at ${loaderData.name}` : 'Book an appointment' }],
  }),
  component: PublicBookingRoute,
  pendingComponent: () => (
    <>
      <SiteHeader />
      <main className="mx-auto grid max-w-6xl gap-4 px-4 pt-8 sm:px-6" aria-busy>
        <span className="sr-only">Loading booking page</span>
        <Skeleton className="h-10 w-72" />
        <Skeleton className="h-5 w-96 max-w-full" />
        <Skeleton className="mt-8 h-20" />
        <Skeleton className="h-20" />
        <Skeleton className="h-20" />
      </main>
    </>
  ),
  errorComponent: ({ error, reset }) => (
    <>
      <SiteHeader />
      <main>
        {isApiError(error, 'not-found') ? (
          <EmptyState
            icon={SearchX}
            title="We couldn’t find that business"
            description="Check the link you were given. The name in the address may have changed."
          />
        ) : (
          <ErrorState error={error} onRetry={reset} />
        )}
      </main>
    </>
  ),
})

function PublicBookingRoute() {
  const { slug } = Route.useParams()
  const { data: business } = useSuspenseQuery(queries.publicBusiness(slug))
  const search = Route.useSearch()
  const navigate = Route.useNavigate()
  return (
    <>
      <SiteHeader />
      <main>
        <BookingPage
          business={business}
          search={search}
          onSearchChange={(next) => void navigate({ search: next, resetScroll: false })}
        />
      </main>
    </>
  )
}
