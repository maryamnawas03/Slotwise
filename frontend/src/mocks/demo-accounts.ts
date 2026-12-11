import type { Role } from '@/api/contract'

/** Seeded logins for the prototype. They exist only in this browser's storage. */
export const DEMO_PASSWORD = 'slotwise-demo'
export const DEMO_SLUG = 'cinnamon-salon'

export const demoAccounts: { role: Role; name: string; email: string }[] = [
  { role: 'owner', name: 'Ruwani Jayasuriya', email: 'owner@slotwise.example' },
  { role: 'staff', name: 'Nimal Perera', email: 'nimal@slotwise.example' },
  { role: 'customer', name: 'Sanduni Fernando', email: 'sanduni@slotwise.example' },
]
