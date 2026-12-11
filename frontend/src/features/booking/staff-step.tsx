import { Users } from 'lucide-react'
import type { PublicStaff } from '@/api/contract'
import { Avatar } from '@/components/ui/avatar'

export const ANYONE = 'any'

export function StaffStep({
  staff,
  toneOf,
  onSelect,
}: {
  staff: PublicStaff[]
  toneOf: (staffId: string) => number
  onSelect: (staffId: string) => void
}) {
  const options = [
    {
      id: ANYONE,
      name: 'Anyone available',
      title: 'Shows the most times',
      avatar: (
        <span className="grid size-12 place-items-center rounded-full bg-primary-soft text-primary-soft-foreground">
          <Users className="size-5" aria-hidden />
        </span>
      ),
    },
    ...staff.map((member) => ({
      id: member.id,
      name: member.name,
      title: member.title,
      avatar: <Avatar name={member.name} tone={toneOf(member.id)} className="size-12" />,
    })),
  ]
  return (
    <ul className="grid gap-3 sm:grid-cols-2">
      {options.map((option) => (
        <li key={option.id}>
          <button
            type="button"
            onClick={() => {
              onSelect(option.id)
            }}
            className="flex h-full w-full items-center gap-4 rounded-lg border bg-surface p-4 text-left transition-[border-color,box-shadow] duration-200 ease-settle hover:border-primary hover:shadow-raised"
          >
            {option.avatar}
            <span className="min-w-0">
              <span className="block font-semibold">{option.name}</span>
              <span className="block text-sm text-muted-foreground">{option.title}</span>
            </span>
          </button>
        </li>
      ))}
    </ul>
  )
}
