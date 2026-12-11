import type { Booking, Business, Service, Staff, TimeOff, User } from '@/api/contract'
import { seedDatabase, topUpDemoBookings } from './seed'

export interface StoredUser extends User {
  salt: string
  passwordHash: string
}

export interface StoredService extends Service {
  businessId: string
}

export interface StoredStaff extends Staff {
  businessId: string
}

export interface StoredTimeOff extends TimeOff {
  businessId: string
}

export interface StoredBooking extends Booking {
  manageToken: string
  customerUserId: string | null
}

export interface Database {
  version: number
  users: StoredUser[]
  /** Bearer token to user id. */
  sessions: Record<string, string>
  businesses: Business[]
  services: StoredService[]
  staff: StoredStaff[]
  timeOff: StoredTimeOff[]
  bookings: StoredBooking[]
  /** Last day that has generated demo bookings. */
  demoSeededThrough: string
}

const KEY = 'slotwise:db'
/** Bump when the stored shape changes, so old demo data is replaced and not misread. */
export const DB_VERSION = 1

/**
 * Runs `work` with exclusive access to the database, then saves it. The lock spans every tab
 * of this browser, so two tabs booking at once are handled one after the other. It stands in
 * for the database transaction and exclusion constraint of the real backend.
 */
export async function transaction<T>(work: (db: Database) => T): Promise<T> {
  return withLock(async () => {
    const db = (await read()) ?? (await seedDatabase(Date.now()))
    topUpDemoBookings(db, Date.now())
    const result = work(db)
    localStorage.setItem(KEY, JSON.stringify(db))
    return result
  })
}

function read(): Promise<Database | null> {
  const raw = localStorage.getItem(KEY)
  if (!raw) return Promise.resolve(null)
  const db = JSON.parse(raw) as Database
  return Promise.resolve(db.version === DB_VERSION ? db : null)
}

let queue: Promise<unknown> = Promise.resolve()

function withLock<T>(work: () => Promise<T>): Promise<T> {
  if ('locks' in navigator) return navigator.locks.request('slotwise:db', work)
  // jsdom has no Web Locks; a queue is enough inside a single context.
  const run = queue.then(work)
  queue = run.catch(() => undefined)
  return run
}
