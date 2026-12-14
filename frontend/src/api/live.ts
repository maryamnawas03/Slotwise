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

const apiBase = import.meta.env.VITE_API_BASE_URL as string | undefined

/**
 * Listens for changes to a business. With the real API this is the server's event stream;
 * with the mock API, a BroadcastChannel reaches every tab of this browser.
 */
function subscribeToBusiness(slug: string, onChange: () => void): () => void {
  if (apiBase) {
    const source = new EventSource(`${apiBase}/api/v1/public/businesses/${slug}/events`)
    source.addEventListener('changed', onChange)
    return () => {
      source.close()
    }
  }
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
