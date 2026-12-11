import { useSyncExternalStore } from 'react'
import { sessionSchema, type Session } from './contract'

/**
 * Holds the signed-in session and keeps tabs in step through the `storage` event.
 * Prototype only: the real API should set an httpOnly cookie instead of returning a token.
 */
const KEY = 'slotwise:session'
const listeners = new Set<() => void>()
let cachedRaw: string | null = null
let cached: Session | null = null

export function getSession(): Session | null {
  const raw = localStorage.getItem(KEY)
  if (raw !== cachedRaw) {
    cachedRaw = raw
    try {
      cached = raw ? sessionSchema.parse(JSON.parse(raw)) : null
    } catch {
      cached = null
    }
  }
  return cached
}

export const getToken = () => getSession()?.token ?? null

export function setSession(session: Session) {
  localStorage.setItem(KEY, JSON.stringify(session))
  listeners.forEach((listener) => listener())
}

export function clearSession() {
  localStorage.removeItem(KEY)
  listeners.forEach((listener) => listener())
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  window.addEventListener('storage', listener)
  return () => {
    listeners.delete(listener)
    window.removeEventListener('storage', listener)
  }
}

export const useSession = () => useSyncExternalStore(subscribe, getSession)
