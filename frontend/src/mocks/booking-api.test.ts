import type { CreateBookingInput, PublicBusiness } from '@/api/contract'
import { api } from '@/api/endpoints'
import { clearSession, setSession } from '@/api/session'
import { addDays, toLocalDate } from '@/domain/time'
import { DEMO_PASSWORD, DEMO_SLUG, demoAccounts } from './demo-accounts'

const customer = { name: 'Test Guest', email: 'guest@mail.example', phone: '' }

async function logIn(role: 'owner' | 'staff' | 'customer') {
  const account = demoAccounts.find((candidate) => candidate.role === role)!
  setSession(await api.auth.login({ email: account.email, password: DEMO_PASSWORD }))
}

/** First free slot at least two days ahead, so the cancellation notice never interferes. */
async function openSlot(staffId: string | null = 'stf_nimal', skip = 0) {
  const business: PublicBusiness = await api.publicPage.business(DEMO_SLUG)
  const { days } = await api.publicPage.availability(DEMO_SLUG, {
    serviceId: 'svc_cut',
    staffId,
    from: addDays(toLocalDate(Date.now(), business.timeZone), 2),
    days: 14,
  })
  const slot = days.flatMap((day) => day.slots)[skip]
  if (!slot) throw new Error('The seed left no free slot')
  const input: CreateBookingInput = {
    serviceId: 'svc_cut',
    staffId,
    startsAt: slot.startsAt,
    customer,
  }
  return { slot, input }
}

const startsOffered = async () =>
  (
    await api.publicPage.availability(DEMO_SLUG, {
      serviceId: 'svc_cut',
      staffId: 'stf_nimal',
      from: addDays(toLocalDate(Date.now(), 'Asia/Colombo'), 2),
      days: 14,
    })
  ).days.flatMap((day) => day.slots.map((slot) => slot.startsAt))

describe('booking', () => {
  it('lets exactly one of several simultaneous requests win a slot', async () => {
    const { input } = await openSlot()
    const results = await Promise.allSettled(
      Array.from({ length: 5 }, () => api.publicPage.book(DEMO_SLUG, input)),
    )
    expect(results.filter(({ status }) => status === 'fulfilled')).toHaveLength(1)
    for (const result of results) {
      if (result.status === 'rejected') {
        expect(result.reason).toMatchObject({ code: 'slot-taken', status: 409 })
      }
    }
  })

  it('removes a booked slot and frees it again when cancelled', async () => {
    const { input } = await openSlot()
    const { booking, manageToken } = await api.publicPage.book(DEMO_SLUG, input)
    expect(await startsOffered()).not.toContain(input.startsAt)
    await api.bookings.cancel(booking.id, manageToken)
    expect(await startsOffered()).toContain(input.startsAt)
  })

  it('shares "anyone" bookings until nobody is free', async () => {
    const { slot, input } = await openSlot(null)
    const assigned = new Set<string>()
    for (const _ of slot.staffIds) {
      assigned.add((await api.publicPage.book(DEMO_SLUG, input)).booking.staffId)
    }
    expect(assigned).toEqual(new Set(slot.staffIds))
    await expect(api.publicPage.book(DEMO_SLUG, input)).rejects.toMatchObject({
      code: 'slot-taken',
    })
  })

  it('refuses a time outside working hours', async () => {
    const { input } = await openSlot()
    const midnight = `${input.startsAt.slice(0, 10)}T20:00:00.000Z`
    await expect(
      api.publicPage.book(DEMO_SLUG, { ...input, startsAt: midnight }),
    ).rejects.toMatchObject({ code: 'slot-unavailable' })
  })
})

describe('changing a booking', () => {
  it('moves to a new time, may overlap its own old time, and frees the old one', async () => {
    const { input } = await openSlot()
    const { booking, manageToken } = await api.publicPage.book(DEMO_SLUG, input)
    const { input: next } = await openSlot('stf_nimal', 1)
    const moved = await api.bookings.reschedule(
      booking.id,
      { startsAt: next.startsAt, staffId: 'stf_nimal' },
      manageToken,
    )
    expect(moved.startsAt).toBe(next.startsAt)
    expect(await startsOffered()).not.toContain(next.startsAt)
  })

  it('is refused inside the cancellation notice', async () => {
    const { input } = await openSlot()
    const { booking, manageToken } = await api.publicPage.book(DEMO_SLUG, input)
    vi.useFakeTimers({ now: Date.parse(input.startsAt) - 60 * 60_000, toFake: ['Date'] })
    await expect(api.bookings.cancel(booking.id, manageToken)).rejects.toMatchObject({
      code: 'too-late',
    })
  })

  it('needs the manage token or the right account', async () => {
    const { input } = await openSlot()
    const { booking } = await api.publicPage.book(DEMO_SLUG, input)
    await expect(api.bookings.get(booking.id)).rejects.toMatchObject({ code: 'not-found' })
    await expect(api.bookings.cancel(booking.id, 'guess')).rejects.toMatchObject({
      code: 'not-found',
    })
  })
})

describe('services', () => {
  it('reach the booking page once someone does them', async () => {
    await logIn('owner')
    const input = { name: 'Manicure', description: '', durationMin: 45, price: 2500 }
    const offered = async () =>
      (await api.publicPage.business(DEMO_SLUG)).services.map(({ name }) => name)
    const { id } = await api.services.create({ ...input, staffIds: [] })
    expect(await offered()).not.toContain('Manicure')
    await api.services.update(id, { ...input, staffIds: ['stf_amaya'] })
    expect(await offered()).toContain('Manicure')
    const doing = (await api.staff.list()).filter(({ serviceIds }) => serviceIds.includes(id))
    expect(doing.map((member) => member.id)).toEqual(['stf_amaya'])
  })
})

describe('roles and tenants', () => {
  it('blocks staff and customers from owner actions', async () => {
    const service = { name: 'X', description: '', durationMin: 30, price: 0, staffIds: [] }
    await expect(api.services.create(service)).rejects.toMatchObject({ code: 'unauthenticated' })
    await logIn('customer')
    await expect(api.services.create(service)).rejects.toMatchObject({ code: 'forbidden' })
    await logIn('staff')
    await expect(api.services.create(service)).rejects.toMatchObject({ code: 'forbidden' })
    await expect(api.business.dashboard()).rejects.toMatchObject({ code: 'forbidden' })
  })

  it('shows staff only their own calendar', async () => {
    await logIn('staff')
    const from = addDays(toLocalDate(Date.now(), 'Asia/Colombo'), -14)
    const bookings = await api.business.bookings({ from, days: 14 })
    expect(bookings.length).toBeGreaterThan(0)
    expect(new Set(bookings.map(({ staffId }) => staffId))).toEqual(new Set(['stf_nimal']))
  })

  it('gives a new owner an empty business that cannot see the demo salon', async () => {
    setSession(
      await api.auth.signup({
        role: 'owner',
        name: 'New Owner',
        email: 'new@mail.example',
        password: 'long-enough',
        businessName: 'Cinnamon Salon',
        timeZone: 'Europe/London',
      }),
    )
    expect(await api.business.get()).toMatchObject({ slug: 'cinnamon-salon-2', currency: 'GBP' })
    expect(await api.staff.list()).toEqual([])
    await expect(api.staff.remove('stf_nimal')).rejects.toMatchObject({ code: 'not-found' })
    clearSession()
  })

  it('rejects a wrong password and a repeated email', async () => {
    const email = demoAccounts[0]!.email
    await expect(api.auth.login({ email, password: 'nope' })).rejects.toMatchObject({
      code: 'invalid-credentials',
    })
    await expect(
      api.auth.signup({ role: 'customer', name: 'A', email, password: 'long-enough' }),
    ).rejects.toMatchObject({ code: 'email-taken' })
  })
})

describe('days off', () => {
  it('closes those days, and is refused while bookings exist', async () => {
    const { input } = await openSlot()
    await logIn('owner')
    const day = toLocalDate(input.startsAt, 'Asia/Colombo')
    await api.publicPage.book(DEMO_SLUG, input)
    await expect(
      api.timeOff.create('stf_nimal', { from: day, to: day, reason: '' }),
    ).rejects.toMatchObject({ code: 'has-bookings' })

    const farDay = addDays(toLocalDate(Date.now(), 'Asia/Colombo'), 40)
    await api.timeOff.create('stf_nimal', { from: farDay, to: addDays(farDay, 6), reason: 'Leave' })
    const { days } = await api.publicPage.availability(DEMO_SLUG, {
      serviceId: 'svc_cut',
      staffId: 'stf_nimal',
      from: farDay,
      days: 8,
    })
    expect(days.slice(0, 7).every(({ slots }) => slots.length === 0)).toBe(true)
  })
})
