import { cn } from '@/lib/utils'

/** Staff colours are assigned by position and never by rank, so a person keeps theirs. */
const tones = [
  'bg-chart-1/15 ring-chart-1/40',
  'bg-chart-2/15 ring-chart-2/40',
  'bg-chart-3/15 ring-chart-3/40',
  'bg-chart-4/15 ring-chart-4/40',
]

export function Avatar({
  name,
  tone = 0,
  className,
}: {
  name: string
  tone?: number
  className?: string
}) {
  const initials = name
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('')
  return (
    <span
      aria-hidden
      className={cn(
        'grid size-10 shrink-0 place-items-center rounded-full text-sm font-semibold text-foreground ring-1 ring-inset',
        tones[tone % tones.length],
        className,
      )}
    >
      {initials}
    </span>
  )
}
