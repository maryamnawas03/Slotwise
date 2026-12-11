import { useSyncExternalStore } from 'react'

const KEY = 'slotwise:theme'
const listeners = new Set<() => void>()

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

const isDark = () => document.documentElement.classList.contains('dark')

/** Starts from the system setting (see index.html) and remembers an explicit choice. */
export function useTheme() {
  const dark = useSyncExternalStore(subscribe, isDark)
  return {
    dark,
    toggle: () => {
      document.documentElement.classList.toggle('dark', !dark)
      localStorage.setItem(KEY, dark ? 'light' : 'dark')
      listeners.forEach((listener) => {
        listener()
      })
    },
  }
}
