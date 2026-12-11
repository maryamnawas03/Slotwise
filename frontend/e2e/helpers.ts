import { expect, type Page } from '@playwright/test'

export const SALON = '/b/cinnamon-salon'

/** Opens the last open day of the visible week, so "too close to book" never interferes. */
export async function openTimes(page: Page, service: RegExp, staff: RegExp) {
  await page.goto(SALON)
  await page.getByRole('button', { name: service }).click()
  await page.getByRole('button', { name: staff }).click()
  await pickLastOpenDay(page)
}

export async function pickLastOpenDay(page: Page) {
  const openDays = page.getByRole('group', { name: 'Day' }).getByRole('button', { name: /free$/ })
  await openDays.last().click()
}

export const times = (page: Page) =>
  page.getByRole('region', { name: /Morning|Afternoon|Evening/ }).getByRole('button')

export async function fillDetails(page: Page, name: string) {
  await page.getByLabel('Name').fill(name)
  await page.getByLabel('Email').fill('guest@mail.example')
}

export const confirm = (page: Page) => page.getByRole('button', { name: 'Confirm booking' }).click()

export async function logInAs(page: Page, role: 'Owner' | 'Staff' | 'Customer') {
  await page.goto('/login')
  await page.getByRole('button', { name: role, exact: true }).click()
  await expect(page).not.toHaveURL(/login/)
}
