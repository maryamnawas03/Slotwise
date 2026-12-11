import { useId } from 'react'
import type { UseFormRegisterReturn } from 'react-hook-form'

interface CheckListProps {
  label: string
  hint?: string
  error?: string | undefined
  options: { id: string; name: string }[]
  field: UseFormRegisterReturn
}

/** A group of checkboxes that share one form field. */
export function CheckList({ label, hint, error, options, field }: CheckListProps) {
  const messageId = useId()
  const message = error ?? hint
  return (
    <fieldset aria-describedby={message ? messageId : undefined}>
      <legend className="text-sm font-medium">{label}</legend>
      <div className="mt-2 divide-y rounded-md border">
        {options.map((option) => (
          <label
            key={option.id}
            className="flex min-h-11 cursor-pointer items-center gap-3 px-3 text-sm transition-colors hover:bg-sunken"
          >
            <input type="checkbox" value={option.id} {...field} className="size-4 accent-primary" />
            {option.name}
          </label>
        ))}
      </div>
      {message && (
        <p
          id={messageId}
          role={error ? 'alert' : undefined}
          className={error ? 'mt-1.5 text-sm text-danger' : 'mt-1.5 text-sm text-muted-foreground'}
        >
          {message}
        </p>
      )}
    </fieldset>
  )
}
