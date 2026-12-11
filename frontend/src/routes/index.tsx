import { createFileRoute, Link } from '@tanstack/react-router'
import { ArrowRight } from 'lucide-react'
import { SiteHeader } from '@/components/site-header'
import { Button } from '@/components/ui/button'
import { LiveDay } from '@/features/landing/live-day'
import { DEMO_SLUG } from '@/mocks/demo-accounts'

export const Route = createFileRoute('/')({
  head: () => ({ meta: [{ title: 'SlotWise: online booking for small businesses' }] }),
  component: LandingPage,
})

const promises = [
  {
    title: 'Free times, live',
    body: 'When someone books, that time disappears for everyone else looking at your page.',
  },
  {
    title: 'One person per slot',
    body: 'If two customers go for the same time, one gets it and the other sees the next best.',
  },
  {
    title: 'Changes without a call',
    body: 'Customers move or cancel from their own link, up to the notice period you set.',
  },
]

function LandingPage() {
  return (
    <div className="flex min-h-dvh flex-col">
      <SiteHeader />
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 pt-10 pb-16 sm:px-6 lg:pt-20">
        <div className="grid items-center gap-12 lg:grid-cols-[1fr_1.05fr] lg:gap-16">
          <div>
            <h1 className="text-4xl leading-[1.08] font-bold sm:text-5xl lg:text-6xl">
              A full day, without the phone calls
            </h1>
            <p className="mt-5 max-w-md text-lg text-pretty text-muted-foreground">
              SlotWise gives salons, tutors and clinics a booking page that always shows the times
              they’re really free.
            </p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <Button size="lg" asChild>
                <Link to="/signup">Create your booking page</Link>
              </Button>
              <Button size="lg" variant="outline" asChild>
                <Link to="/b/$slug" params={{ slug: DEMO_SLUG }}>
                  Try the demo salon <ArrowRight aria-hidden />
                </Link>
              </Button>
            </div>
          </div>
          <LiveDay />
        </div>
        <ul className="mt-16 grid gap-8 border-t pt-10 sm:grid-cols-3 lg:mt-24">
          {promises.map((promise) => (
            <li key={promise.title}>
              <h2 className="font-semibold">{promise.title}</h2>
              <p className="mt-1.5 text-pretty text-muted-foreground">{promise.body}</p>
            </li>
          ))}
        </ul>
      </main>
    </div>
  )
}
