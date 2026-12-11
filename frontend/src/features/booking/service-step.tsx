import { ChevronRight } from 'lucide-react'
import type { PublicBusiness } from '@/api/contract'
import { formatDuration, formatPrice } from '@/lib/format'

export function ServiceStep({
  business,
  onSelect,
}: {
  business: PublicBusiness
  onSelect: (serviceId: string) => void
}) {
  return (
    <ul className="grid gap-3">
      {business.services.map((service) => (
        <li key={service.id}>
          <button
            type="button"
            onClick={() => {
              onSelect(service.id)
            }}
            className="group flex w-full items-center gap-4 rounded-lg border bg-surface p-4 text-left transition-[border-color,box-shadow] duration-200 ease-settle hover:border-primary hover:shadow-raised sm:p-5"
          >
            <span className="min-w-0 flex-1">
              <span className="block font-semibold">{service.name}</span>
              {service.description && (
                <span className="mt-0.5 block text-sm text-muted-foreground">
                  {service.description}
                </span>
              )}
            </span>
            <span className="text-right">
              <span className="block font-semibold tabular-nums">
                {formatPrice(service.price, business.currency)}
              </span>
              <span className="block text-sm text-muted-foreground">
                {formatDuration(service.durationMin)}
              </span>
            </span>
            <ChevronRight
              className="size-5 text-muted-foreground transition-transform duration-200 ease-settle group-hover:translate-x-0.5 group-hover:text-primary"
              aria-hidden
            />
          </button>
        </li>
      ))}
    </ul>
  )
}
