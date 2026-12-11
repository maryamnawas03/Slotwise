import { Copy } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'

/** Stands in for the charts until there is something to chart. */
export function SharePanel({ slug }: { slug: string }) {
  const path = `/b/${slug}`
  const url = `${window.location.origin}${path}`
  return (
    <section
      aria-labelledby="share"
      className="min-w-0 rounded-xl border bg-surface p-5 sm:p-6 xl:col-span-2"
    >
      <h2 id="share" className="text-lg font-semibold">
        Your booking page is ready
      </h2>
      <p className="mt-1 text-sm text-muted-foreground">
        Share this link with customers. Their bookings show up here and on your calendar.
      </p>
      <div className="mt-5 flex flex-wrap items-center gap-3">
        <a
          href={path}
          target="_blank"
          rel="noreferrer"
          className="min-w-0 py-2 font-medium break-all text-primary underline underline-offset-4"
        >
          {url.replace(/^https?:\/\//, '')}
          <span className="sr-only"> (opens in a new tab)</span>
        </a>
        <Button
          variant="outline"
          onClick={() => {
            navigator.clipboard.writeText(url).then(
              () => toast.success('Link copied'),
              () => toast.error('Your browser blocked copying. Select the link and copy it.'),
            )
          }}
        >
          <Copy aria-hidden /> Copy link
        </Button>
      </div>
    </section>
  )
}
