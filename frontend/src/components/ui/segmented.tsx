import { ToggleGroup } from 'radix-ui'
import { cn } from '@/lib/utils'

interface SegmentedProps<T extends string> {
  label: string
  value: T
  onChange: (value: T) => void
  options: { value: T; label: string }[]
  className?: string
}

export function Segmented<T extends string>({
  label,
  value,
  onChange,
  options,
  className,
}: SegmentedProps<T>) {
  return (
    <ToggleGroup.Root
      type="single"
      aria-label={label}
      value={value}
      onValueChange={(next) => {
        // Radix emits '' when the active item is pressed again.
        if (next) onChange(next as T)
      }}
      className={cn('inline-flex rounded-md bg-sunken p-1', className)}
    >
      {options.map((option) => (
        <ToggleGroup.Item
          key={option.value}
          value={option.value}
          className="h-9 flex-1 rounded-sm px-4 text-sm font-medium text-muted-foreground transition-colors data-[state=on]:bg-surface data-[state=on]:text-foreground data-[state=on]:shadow-raised"
        >
          {option.label}
        </ToggleGroup.Item>
      ))}
    </ToggleGroup.Root>
  )
}
