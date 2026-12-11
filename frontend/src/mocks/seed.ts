import type { Weekday } from '@/domain/time'
import {
  addDays,
  dateRange,
  daysBetween,
  MINUTE,
  timeToMinutes,
  toLocalDate,
  weekdayOf,
  zonedToEpoch,
} from '@/domain/time'
import { overlaps, type TimeWindow } from '@/domain/slots'
import { DB_VERSION, type Database, type StoredBooking, type StoredStaff } from './db'
import { demoAccounts, DEMO_PASSWORD, DEMO_SLUG } from './demo-accounts'
import { hashPassword } from './password'

const BUSINESS_ID = 'biz_demo'
const TIME_ZONE = 'Asia/Colombo'
const HISTORY_DAYS = 63
const FUTURE_DAYS = 21

const services = [
  {
    id: 'svc_cut',
    name: 'Haircut',
    description: 'Consultation, wash, cut and finish',
    durationMin: 45,
    price: 3500,
  },
  {
    id: 'svc_beard',
    name: 'Beard trim',
    description: 'Shape, trim and hot towel',
    durationMin: 30,
    price: 1800,
  },
  {
    id: 'svc_blowdry',
    name: 'Blow-dry and style',
    description: 'Wash, blow-dry and styling',
    durationMin: 60,
    price: 4000,
  },
  {
    id: 'svc_colour',
    name: 'Full colour',
    description: 'Single-shade colour with gloss and blow-dry',
    durationMin: 120,
    price: 12500,
  },
]

const weekly = (byDay: Partial<Record<Weekday, TimeWindow[]>>) =>
  ([1, 2, 3, 4, 5, 6, 7] as const).map((weekday) => ({ weekday, windows: byDay[weekday] ?? [] }))

const split: TimeWindow[] = [
  { start: '09:00', end: '13:00' },
  { start: '14:00', end: '18:00' },
]
const late: TimeWindow[] = [
  { start: '11:00', end: '15:00' },
  { start: '16:00', end: '20:00' },
]
const middle: TimeWindow[] = [
  { start: '10:00', end: '13:30' },
  { start: '14:30', end: '18:30' },
]

const staff: StoredStaff[] = [
  {
    id: 'stf_nimal',
    businessId: BUSINESS_ID,
    name: 'Nimal Perera',
    title: 'Senior stylist',
    serviceIds: ['svc_cut', 'svc_beard', 'svc_blowdry'],
    weeklyHours: weekly({ 2: split, 3: split, 4: split, 5: split, 6: split }),
  },
  {
    id: 'stf_amaya',
    businessId: BUSINESS_ID,
    name: 'Amaya de Silva',
    title: 'Colourist',
    serviceIds: ['svc_cut', 'svc_blowdry', 'svc_colour'],
    weeklyHours: weekly({ 1: middle, 3: middle, 4: middle, 5: middle, 6: middle }),
  },
  {
    id: 'stf_dilan',
    businessId: BUSINESS_ID,
    name: 'Dilan Wickramasinghe',
    title: 'Barber',
    serviceIds: ['svc_cut', 'svc_beard'],
    weeklyHours: weekly({ 1: late, 4: late, 5: late, 6: late, 7: late }),
  },
]

const customerNames = [
  'Tharindu Gamage',
  'Ishara Bandara',
  'Kavya Nair',
  'Fathima Rizwan',
  'Roshan Alwis',
  'Meera Pillai',
  'Chamodi Senanayake',
  'Arjun Selvam',
  'Dinithi Rajapaksha',
  'Hashan Mendis',
  'Zainab Cader',
  'Lakshan Herath',
  'Nadeesha Weerasinghe',
  'Yohan Pieris',
  'Anushka Ratnayake',
  'Imran Farook',
]

/** Small seeded generator, so each day looks the same on every machine. */
function randomFrom(seed: string): () => number {
  let state = 2166136261
  for (const char of seed) state = Math.imul(state ^ char.charCodeAt(0), 16777619)
  return () => {
    state = (state + 0x6d2b79f5) | 0
    let t = Math.imul(state ^ (state >>> 15), 1 | state)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** Chance that a free start time is booked: late afternoons and Saturdays are busiest. */
function demand(weekday: Weekday, minutes: number, daysAhead: number): number {
  const hour = minutes / 60
  const byHour = hour < 11 ? 0.45 : hour < 15 ? 0.4 : hour < 18 ? 0.75 : 0.6
  const byDay = weekday === 6 ? 1.3 : weekday === 5 ? 1.15 : weekday <= 2 ? 0.75 : 0.95
  const byLead = daysAhead <= 0 ? 1 : Math.max(0.2, 0.85 - daysAhead * 0.05)
  return Math.min(0.95, byHour * byDay * byLead)
}

function generateDay(member: StoredStaff, date: string, today: string, now: number) {
  const random = randomFrom(`${member.id}:${date}`)
  const weekday = weekdayOf(date)
  const offered = services.filter((service) => member.serviceIds.includes(service.id))
  const windows = member.weeklyHours.find((day) => day.weekday === weekday)?.windows ?? []
  const bookings: StoredBooking[] = []

  for (const window of windows) {
    const end = timeToMinutes(window.end)
    let cursor = timeToMinutes(window.start)
    while (cursor < end) {
      const service = offered[Math.floor(random() * offered.length)]
      const wanted = random() < demand(weekday, cursor, daysBetween(today, date))
      if (!service || !wanted || cursor + service.durationMin > end) {
        cursor += 30
        continue
      }
      const name = customerNames[Math.floor(random() * customerNames.length)] ?? 'Guest'
      const startsAt = zonedToEpoch(date, '00:00', TIME_ZONE) + cursor * MINUTE
      const endsAt = startsAt + service.durationMin * MINUTE
      const missed = random() < 0.08
      bookings.push({
        id: `bkg_${member.id.slice(4)}_${date}_${cursor}`,
        businessId: BUSINESS_ID,
        staffId: member.id,
        staffName: member.name,
        serviceId: service.id,
        serviceName: service.name,
        durationMin: service.durationMin,
        price: service.price,
        startsAt: new Date(startsAt).toISOString(),
        endsAt: new Date(endsAt).toISOString(),
        status: endsAt > now ? 'confirmed' : missed ? 'no_show' : 'completed',
        customer: {
          name,
          email: `${name.toLowerCase().replaceAll(' ', '.')}@mail.example`,
          phone: `077 555 ${String(1000 + Math.floor(random() * 9000))}`,
        },
        manageToken: crypto.randomUUID(),
        customerUserId: null,
      })
      cursor += Math.ceil(service.durationMin / 30) * 30
    }
  }
  return bookings
}

const isActive = ({ status }: StoredBooking) => status === 'confirmed'

export async function seedDatabase(now: number): Promise<Database> {
  const today = toLocalDate(now, TIME_ZONE)
  const users = await Promise.all(
    demoAccounts.map(async (account) => {
      const salt = `demo-${account.role}`
      return {
        id: `usr_${account.role}`,
        name: account.name,
        email: account.email,
        role: account.role,
        businessId: account.role === 'customer' ? null : BUSINESS_ID,
        staffId: account.role === 'staff' ? 'stf_nimal' : null,
        salt,
        passwordHash: await hashPassword(DEMO_PASSWORD, salt),
      }
    }),
  )

  const db: Database = {
    version: DB_VERSION,
    users,
    sessions: {},
    businesses: [
      {
        id: BUSINESS_ID,
        slug: DEMO_SLUG,
        name: 'Cinnamon Salon',
        tagline: 'Cuts, colour and grooming in the heart of Colombo 7',
        address: '24 Ward Place, Colombo 7',
        phone: '011 555 0142',
        timeZone: TIME_ZONE,
        currency: 'LKR',
        slotStepMin: 30,
        cancellationNoticeHours: 3,
      },
    ],
    services: services.map((service) => ({ ...service, businessId: BUSINESS_ID })),
    staff: structuredClone(staff),
    timeOff: [],
    bookings: [],
    demoSeededThrough: addDays(today, -HISTORY_DAYS - 1),
  }
  topUpDemoBookings(db, now)
  assignDemoCustomer(db, now)
  return db
}

/** Keeps the demo salon busy as real days go by, without touching anything already booked. */
export function topUpDemoBookings(db: Database, now: number) {
  const through = addDays(toLocalDate(now, TIME_ZONE), FUTURE_DAYS)
  const missing = daysBetween(db.demoSeededThrough, through)
  if (missing <= 0) return
  const today = toLocalDate(now, TIME_ZONE)
  for (const date of dateRange(addDays(db.demoSeededThrough, 1), missing)) {
    for (const member of db.staff.filter(({ businessId }) => businessId === BUSINESS_ID)) {
      const taken = [...db.bookings.filter(isActive), ...db.timeOff].filter(
        ({ staffId }) => staffId === member.id,
      )
      db.bookings.push(
        ...generateDay(member, date, today, now).filter(
          (booking) => !taken.some((block) => overlaps(block, booking)),
        ),
      )
    }
  }
  db.demoSeededThrough = through
}

function assignDemoCustomer(db: Database, now: number) {
  const user = db.users.find((candidate) => candidate.role === 'customer')
  if (!user) return
  const sorted = db.bookings.toSorted((a, b) => a.startsAt.localeCompare(b.startsAt))
  const upcoming = sorted.find(({ startsAt }) => Date.parse(startsAt) > now + 2 * 24 * 60 * MINUTE)
  const past = sorted.filter(
    ({ status, startsAt }) => status === 'completed' && Date.parse(startsAt) < now,
  )
  for (const booking of [upcoming, past.at(-40), past.at(-260)]) {
    if (!booking) continue
    booking.customerUserId = user.id
    booking.customer = { name: user.name, email: user.email, phone: '077 555 0199' }
  }
}
