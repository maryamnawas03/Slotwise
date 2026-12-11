import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

/** The appointment card. It fills in while booking and becomes the confirmation. */
export function Ticket({
  header,
  children,
  footer,
  className,
}: {
  header: ReactNode
  children: ReactNode
  footer?: ReactNode
  className?: string
}) {
  return (
    <div className={cn('rounded-xl border bg-surface shadow-raised', className)}>
      <div className="px-5 py-4 sm:px-6">{header}</div>
      <div className="relative border-t border-dashed" aria-hidden>
        <span className="absolute -top-2 -left-[9px] size-4 rounded-full border bg-background [clip-path:inset(0_0_0_50%)]" />
        <span className="absolute -top-2 -right-[9px] size-4 rounded-full border bg-background [clip-path:inset(0_50%_0_0)]" />
      </div>
      <div className="px-5 py-4 sm:px-6">{children}</div>
      {footer && <div className="border-t px-5 py-4 sm:px-6">{footer}</div>}
    </div>
  )
}

export function TicketRow({
  label,
  value,
  detail,
  onChange,
}: {
  label: string
  value?: string | undefined
  detail?: ReactNode
  onChange?: (() => void) | undefined
}) {
  return (
    <div className={cn('relative py-2', !value && 'max-lg:hidden')}>
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd className={cn('font-medium', !value && 'font-normal text-muted-foreground')}>
        <span className={cn('block', onChange && 'pr-20')}>
          {value ?? 'Not chosen yet'}
          {detail && (
            <span className="block text-sm font-normal text-muted-foreground">{detail}</span>
          )}
        </span>
        {onChange && (
          <button
            type="button"
            onClick={onChange}
            className="absolute top-1/2 -right-2 h-11 -translate-y-1/2 rounded-md px-2 text-sm font-semibold text-primary underline-offset-4 hover:underline"
          >
            Change<span className="sr-only"> {label.toLowerCase()}</span>
          </button>
        )}
      </dd>
    </div>
  )
}
