import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

/**
 * Shown on hover and keyboard focus of the parent `group`. `position` runs from 0 (first mark)
 * to 1 (last) and keeps the bubble inside the panel at both ends.
 */
export function ChartTooltip({ position, children }: { position: number; children: ReactNode }) {
  return (
    <span
      aria-hidden
      className={cn(
        'pointer-events-none absolute bottom-full z-20 mb-1.5 rounded-sm bg-foreground px-2.5 py-1.5 text-xs font-medium whitespace-nowrap text-background opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100',
        position < 0.3 ? 'left-0' : position > 0.7 ? 'right-0' : 'left-1/2 -translate-x-1/2',
      )}
    >
      {children}
    </span>
  )
}
