import type { ComponentProps } from 'react'
import { cn } from '@/lib/utils'

export const fieldClasses =
  'border-input bg-surface placeholder:text-muted-foreground aria-invalid:border-danger h-11 w-full min-w-0 rounded-md border px-3 text-base transition-colors disabled:opacity-50 sm:text-sm'

export function Input({ className, ...props }: ComponentProps<'input'>) {
  return <input className={cn(fieldClasses, className)} {...props} />
}
