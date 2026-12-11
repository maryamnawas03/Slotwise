import { expect, test } from '@playwright/test'
import { confirm, fillDetails, openTimes, pickLastOpenDay, times } from './helpers'

test('a customer books, reschedules and cancels without an account', async ({ page }) => {
  await openTimes(page, /Haircut/, /Nimal Perera/)
  const time = (await times(page).first().textContent())!.trim()
  await times(page).first().click()

  // The visitor is in New York. The salon's time leads and theirs is explained.
  const ticket = page.getByRole('complementary', { name: 'Your booking' })
  await expect(ticket).toContainText(time)
  await expect(ticket).toContainText('where you are')

  await fillDetails(page, 'Maya Holt')
  await confirm(page)
  await expect(page.getByRole('heading', { name: 'You’re booked' })).toBeVisible()
  await expect(page.getByRole('main')).toContainText(time)

  await page.getByRole('button', { name: 'Reschedule' }).click()
  const sheet = page.getByRole('dialog', { name: 'Pick a new time' })
  await pickLastOpenDay(page)
  const next = times(page).last()
  const nextTime = (await next.textContent())!.trim()
  await next.click()
  await sheet.getByRole('button', { name: /^Move to/ }).click()
  await expect(sheet).toBeHidden()
  await expect(page.getByRole('main')).toContainText(nextTime)

  await page.getByRole('button', { name: 'Cancel booking' }).click()
  await page.getByRole('alertdialog').getByRole('button', { name: 'Cancel booking' }).click()
  await expect(page.getByRole('heading', { name: 'This booking is cancelled' })).toBeVisible()
})

test('Back, refresh and a shared link keep the choices', async ({ page }) => {
  await openTimes(page, /Beard trim/, /Dilan/)
  await times(page).first().click()
  await expect(page.getByRole('heading', { name: 'Who is the booking for?' })).toBeVisible()
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Who is the booking for?' })).toBeVisible()
  await page.goBack()
  await expect(page.getByRole('heading', { name: 'When suits you?' })).toBeVisible()
})

test('a slot disappears from other open tabs when it is booked', async ({ page, context }) => {
  const watcher = await context.newPage()
  await openTimes(page, /Haircut/, /Nimal/)
  await openTimes(watcher, /Haircut/, /Nimal/)
  const time = (await times(page).first().textContent())!.trim()
  const watched = times(watcher).filter({ hasText: time })
  await expect(watched).toHaveCount(1)

  await times(page).first().click()
  await fillDetails(page, 'First Guest')
  await confirm(page)
  await expect(page.getByRole('heading', { name: 'You’re booked' })).toBeVisible()
  await expect(watched).toHaveCount(0)
})

test('two customers confirm the same slot at once: one wins, the other is helped', async ({
  page,
  context,
}) => {
  const rival = await context.newPage()
  const guests = [
    { page, name: 'First Guest' },
    { page: rival, name: 'Second Guest' },
  ]
  for (const guest of guests) {
    await openTimes(guest.page, /Haircut/, /Nimal/)
    await times(guest.page).first().click()
    await fillDetails(guest.page, guest.name)
  }
  await Promise.all(guests.map((guest) => confirm(guest.page)))

  const isBooked = (candidate: typeof page) =>
    candidate.getByRole('heading', { name: 'You’re booked' })
  await expect
    .poll(async () => (await isBooked(page).count()) + (await isBooked(rival).count()))
    .toBe(1)

  const loser = (await isBooked(page).count()) === 1 ? guests[1]! : guests[0]!
  const notice = loser.page.getByRole('alert').filter({ hasText: 'Someone just booked' })
  await expect(notice).toBeVisible()
  await expect(loser.page.getByLabel('Name')).toHaveValue(loser.name)

  await notice.getByRole('button').first().click()
  await expect(notice).toBeHidden()
  await confirm(loser.page)
  await expect(isBooked(loser.page)).toBeVisible()
})

test('booking works with the keyboard alone', async ({ page, isMobile }) => {
  test.skip(isMobile, 'Phones have no Tab key')
  await page.goto('/b/cinnamon-salon')
  const press = async (name: RegExp) => {
    const target = page.getByRole('button', { name }).first()
    await expect(target).toBeVisible()
    for (let i = 0; i < 40; i++) {
      if (await target.evaluate((element) => element === document.activeElement)) break
      await page.keyboard.press('Tab')
    }
    await expect(target).toBeFocused()
    await page.keyboard.press('Enter')
  }
  await press(/Haircut/)
  await expect(page.getByRole('heading', { name: 'Who would you like to see?' })).toBeFocused()
  await press(/Anyone/)
  await expect(page.getByRole('heading', { name: 'When suits you?' })).toBeFocused()
  await press(/^\d{1,2}:\d{2}$/)
  await expect(page.getByRole('heading', { name: 'Who is the booking for?' })).toBeFocused()
})

test('unknown links explain themselves', async ({ page }) => {
  await page.goto('/b/no-such-salon')
  await expect(page.getByText('We couldn’t find that business')).toBeVisible()
  await page.goto('/bookings/nope')
  await expect(page.getByText('We couldn’t find that booking')).toBeVisible()
})
