import { Link } from '@tanstack/react-router'

/** The mark keeps its own colours in both themes. */
export function Logo() {
  return (
    <Link to="/" className="inline-flex items-center gap-2.5 rounded-sm text-lg font-bold">
      <svg viewBox="0 0 32 32" className="size-7" aria-hidden>
        <rect width="32" height="32" rx="9" fill="#0f5c4d" />
        <g fill="#ffffff" opacity=".45">
          <rect x="7" y="8" width="18" height="4" rx="2" />
          <rect x="7" y="20" width="18" height="4" rx="2" />
        </g>
        <rect x="7" y="14" width="11" height="4" rx="2" fill="#f2a65a" />
      </svg>
      <span className="max-[22rem]:sr-only">SlotWise</span>
    </Link>
  )
}
