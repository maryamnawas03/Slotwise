import { authHandlers } from './auth'
import { bookingHandlers } from './bookings'
import { businessHandlers } from './business'
import { publicHandlers } from './public'

export const handlers = [
  ...authHandlers,
  ...publicHandlers,
  ...bookingHandlers,
  ...businessHandlers,
]
