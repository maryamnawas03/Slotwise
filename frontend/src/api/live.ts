import { useQueryClient } from '@tanstack/react-query'
import { useEffect } from 'react'

const CHANNEL = 'slotwise:live'

interface LiveMessage {
  slug: string
}

/** Called by the mock server after any change that affects free slots. */
export function publishChange(slug: string) {
  const channel = new BroadcastChannel(CHANNEL)
  channel.postMessage({ slug } satisfies LiveMessage)
  channel.close()
}

/**
 * Listens for changes to a business. BroadcastChannel reaches every tab of this browser.
 * With the real API, swap the body for an EventSource on `/public/businesses/{slug}/events`.
 */
function subscribeToBusiness(slug: string, onChange: () => void): () => void {
  const channel = new BroadcastChannel(CHANNEL)
  channel.onmessage = (event: MessageEvent<LiveMessage>) => {
    if (event.data.slug === slug) onChange()
  }
  return () => {
    channel.close()
  }
}

/** Refetches anything that depends on bookings when another visitor changes them. */
export function useLiveBusiness(slug: string | undefined) {
  const queryClient = useQueryClient()
  useEffect(() => {
    if (!slug) return
    return subscribeToBusiness(slug, () => {
      void queryClient.invalidateQueries({
        predicate: ({ queryKey }) => queryKey[0] === 'live',
      })
    })
  }, [queryClient, slug])
}
