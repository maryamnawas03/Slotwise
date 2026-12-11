import { expect, test } from '@playwright/test'
import { confirm, fillDetails, logInAs, openTimes, pickLastOpenDay, times } from './helpers'

test('a new owner goes from signup to a first booking', async ({ page }) => {
  await page.goto('/signup')
  await page.getByLabel('Business name').fill('Bright Minds Tutoring')
  await page.getByLabel('Time zone').selectOption('Europe/London')
  await page.getByLabel('Your name').fill('Alex Reed')
  await page.getByLabel('Email').fill('alex@mail.example')
  await page.getByLabel('Password').fill('long-enough-1')
  await page.getByRole('button', { name: 'Create account' }).click()

  await page.getByRole('link', { name: /Add your services/ }).click()
  await page.getByRole('button', { name: 'Add service' }).click()
  const form = page.getByRole('dialog')
  await form.getByRole('radio', { name: 'Tutor' }).click()
  await form.getByRole('button', { name: 'One-to-one lesson' }).click()
  await expect(form.getByLabel('Length in minutes')).toHaveValue('60')
  // The price is left to the owner, and is asked for before saving.
  await form.getByRole('button', { name: 'Add service' }).click()
  await expect(form.getByText('Enter a price, or 0 if it is free')).toBeVisible()
  await form.getByRole('textbox', { name: 'Name' }).fill('Maths lesson')
  await form.getByLabel('Price in GBP').fill('35')
  await form.getByRole('button', { name: 'Add service' }).click()
  await expect(page.getByRole('button', { name: 'Edit Maths lesson' })).toBeVisible()

  await page.getByRole('link', { name: 'Team' }).click()
  await page.getByRole('button', { name: 'Add person' }).click()
  await page.getByRole('textbox', { name: 'Name' }).fill('Alex Reed')
  await page.getByRole('dialog').getByRole('button', { name: 'Add person' }).click()
  await expect(page.getByRole('heading', { name: 'Weekly hours' })).toBeVisible()

  // A service added after the team is bookable too.
  await page.getByRole('link', { name: 'Services' }).click()
  await page.getByRole('button', { name: 'Add service' }).click()
  await form.getByRole('button', { name: 'Trial lesson' }).click()
  await form.getByLabel('Price in GBP').fill('0')
  await expect(form.getByRole('checkbox', { name: 'Alex Reed' })).toBeChecked()
  await form.getByRole('button', { name: 'Add service' }).click()
  await expect(page.getByRole('button', { name: 'Edit Trial lesson' })).toBeVisible()

  await page.getByRole('link', { name: 'Dashboard' }).click()
  await expect(page.getByRole('heading', { name: 'Your booking page is ready' })).toBeVisible()

  await page.goto('/b/bright-minds-tutoring')
  await expect(page.getByRole('button', { name: /Trial lesson/ })).toBeVisible()
  await page.getByRole('button', { name: /Maths lesson/ }).click()
  await pickLastOpenDay(page)
  await times(page).first().click()
  await fillDetails(page, 'First Student')
  await confirm(page)
  await expect(page.getByRole('heading', { name: 'You’re booked' })).toBeVisible()
})

test('a new booking appears on the open owner calendar without a refresh', async ({
  page,
  context,
}) => {
  await openTimes(page, /Beard trim/, /Nimal/)
  await times(page).first().click()
  const slot = new URL(page.url()).searchParams.get('slot')!.replaceAll('"', '')
  const date = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Colombo' }).format(new Date(slot))
  const owner = await context.newPage()
  await logInAs(owner, 'Owner')
  await owner.goto(`/app/calendar?date=${date}`)
  await expect(owner.getByRole('region', { name: 'Calendar' })).toBeVisible()

  await fillDetails(page, 'Live Guest')
  await confirm(page)
  await expect(owner.getByRole('button', { name: /Live Guest/ })).toBeVisible()
})

test('staff see their own calendar and cannot open owner pages', async ({ page }) => {
  await logInAs(page, 'Staff')
  await expect(page).toHaveURL(/calendar/)
  await expect(page.getByRole('region', { name: 'Calendar' })).toContainText('Nimal Perera')
  await expect(page.getByText('Amaya de Silva')).toHaveCount(0)
  await page.goto('/app/dashboard')
  await expect(page).toHaveURL(/calendar/)
  await page.goto('/app/team/stf_amaya')
  await expect(page).toHaveURL(/calendar/)
})

test('a past appointment can be marked as a no-show', async ({ page }) => {
  await logInAs(page, 'Owner')
  await page.goto('/app/calendar?view=week')
  await page.getByRole('button', { name: 'Previous week' }).click()
  const attended = page.getByRole('button', { name: /Attended$/ }).first()
  await attended.click()
  const sheet = page.getByRole('dialog')
  await sheet.getByRole('radio', { name: 'No-show' }).click()
  await expect(sheet.getByRole('radio', { name: 'No-show' })).toBeChecked()
})

test('closing a day removes it from the booking page', async ({ page }) => {
  await logInAs(page, 'Owner')
  await page.goto('/app/team/stf_nimal')
  for (const day of ['Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']) {
    await page.getByRole('switch', { name: `Works on ${day}` }).click()
  }
  await page.getByRole('button', { name: 'Save hours' }).click()
  await expect(page.getByText('Weekly hours saved')).toBeVisible()
  await page.goto('/b/cinnamon-salon?service=svc_cut&staff=stf_nimal')
  await expect(page.getByText('Nothing is free this week.')).toBeVisible()
})

test('protected pages return to where you were after login', async ({ page }) => {
  await page.goto('/app/services')
  await expect(page).toHaveURL(/login/)
  await page.getByRole('button', { name: 'Owner', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Services' })).toBeVisible()
  await page.getByRole('button', { name: 'Log out' }).click()
  await expect(page).toHaveURL(/login/)
})

test('a customer sees their bookings', async ({ page }) => {
  await logInAs(page, 'Customer')
  await expect(page.getByRole('heading', { name: 'Coming up' })).toBeVisible()
  await page.getByRole('main').getByRole('list').first().getByRole('link').first().click()
  await expect(page.getByRole('button', { name: 'Reschedule' })).toBeVisible()
})

test('no page scrolls sideways on a small phone', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 })
  const expectNoOverflow = async (path: string) => {
    await page.goto(path)
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
    await expect(page.getByRole('status')).toHaveCount(0)
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    )
    expect(overflow, path).toBeLessThanOrEqual(0)
  }
  for (const path of ['/', '/signup', '/b/cinnamon-salon']) await expectNoOverflow(path)
  await logInAs(page, 'Owner')
  for (const path of ['dashboard', 'calendar', 'services', 'team', 'team/stf_nimal', 'settings']) {
    await expectNoOverflow(`/app/${path}`)
  }
  await page.getByRole('button', { name: 'Log out' }).click()
  await logInAs(page, 'Customer')
  await expectNoOverflow('/my-bookings')
})
