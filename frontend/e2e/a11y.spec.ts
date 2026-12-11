import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import { fillDetails, logInAs, openTimes, times } from './helpers'

// Each test scans several full pages.
test.describe.configure({ timeout: 90_000 })

async function expectAccessible(page: Page) {
  await page.evaluate(() => Promise.all(document.getAnimations().map((a) => a.finished)))
  const { violations } = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'])
    .analyze()
  expect(
    violations.map(({ id, nodes }) => ({
      id,
      targets: nodes.map(({ target }) => target.join(' ')),
    })),
  ).toEqual([])
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  )
  expect(overflow, 'the page must not scroll sideways').toBeLessThanOrEqual(0)
}

for (const colorScheme of ['light', 'dark'] as const) {
  test.describe(`${colorScheme} theme`, () => {
    // Without motion, colours are final as soon as a page is ready.
    test.use({ colorScheme, contextOptions: { reducedMotion: 'reduce' } })

    test('public pages', async ({ page }) => {
      for (const path of ['/', '/login', '/signup', '/b/cinnamon-salon']) {
        await page.goto(path)
        await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
        await expectAccessible(page)
      }
    })

    test('booking steps', async ({ page }) => {
      await openTimes(page, /Haircut/, /Anyone/)
      await expect(times(page).first()).toBeVisible()
      await expectAccessible(page)
      await times(page).first().click()
      await page.getByRole('button', { name: 'Confirm booking' }).click()
      await expect(page.getByText('Enter your name')).toBeVisible()
      await expectAccessible(page)
      await fillDetails(page, 'Maya Holt')
      await page.getByRole('button', { name: 'Confirm booking' }).click()
      await expect(page.getByRole('heading', { name: 'You’re booked' })).toBeVisible()
      await expectAccessible(page)
      await page.getByRole('button', { name: 'Reschedule' }).click()
      await expect(times(page).first()).toBeVisible()
      await expectAccessible(page)
    })

    test('workspace', async ({ page }) => {
      await logInAs(page, 'Owner')
      const ready: [string, string][] = [
        ['/app/dashboard', 'Busiest hours'],
        ['/app/calendar', 'Nimal Perera'],
        ['/app/calendar?view=week', 'Mon'],
        ['/app/services', 'Haircut'],
        ['/app/team', 'Nimal Perera'],
        ['/app/team/stf_nimal', 'Weekly hours'],
        ['/app/settings', 'Save settings'],
      ]
      for (const [path, text] of ready) {
        await page.goto(path)
        await expect(page.getByRole('main').getByText(text).first()).toBeVisible()
        await expectAccessible(page)
      }
      await page.goto('/app/services')
      await page.getByRole('button', { name: 'Add service' }).click()
      await expect(page.getByRole('heading', { name: 'Start from an example' })).toBeVisible()
      await expectAccessible(page)
    })

    test('customer account', async ({ page }) => {
      await logInAs(page, 'Customer')
      await expect(page.getByRole('heading', { name: 'Coming up' })).toBeVisible()
      await expectAccessible(page)
    })
  })
}
