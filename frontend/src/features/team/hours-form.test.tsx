import { fireEvent, screen, waitFor } from '@testing-library/react'
import { api } from '@/api/endpoints'
import { setSession } from '@/api/session'
import { DEMO_PASSWORD, demoAccounts } from '@/mocks/demo-accounts'
import { renderWithQuery } from '@/test/render'
import { HoursForm } from './hours-form'

async function setup() {
  setSession(await api.auth.login({ email: demoAccounts[0]!.email, password: DEMO_PASSWORD }))
  const load = async () => (await api.staff.list()).find(({ id }) => id === 'stf_nimal')!
  const view = renderWithQuery(<HoursForm member={await load()} />)
  return { ...view, load }
}

describe('HoursForm', () => {
  it('opens a closed day and saves it', async () => {
    const { user, load } = await setup()
    expect(screen.getByRole('button', { name: 'Save hours' })).toBeDisabled()
    await user.click(screen.getByRole('switch', { name: 'Works on Monday' }))
    await user.click(screen.getByRole('button', { name: 'Save hours' }))
    await waitFor(async () => {
      expect((await load()).weeklyHours[0]?.windows).toEqual([{ start: '09:00', end: '17:00' }])
    })
  })

  it('explains a shift that ends before it starts, and does not save it', async () => {
    const { user, load } = await setup()
    fireEvent.change(screen.getByLabelText('Tuesday, shift 1 ends'), { target: { value: '08:00' } })
    await user.click(screen.getByRole('button', { name: 'Save hours' }))
    expect(await screen.findByText('End must be after start')).toBeVisible()
    expect(screen.getByLabelText('Tuesday, shift 1 ends')).toBeInvalid()
    expect((await load()).weeklyHours[1]?.windows[0]?.end).toBe('13:00')
  })

  it('rejects overlapping shifts', async () => {
    const { user } = await setup()
    fireEvent.change(screen.getByLabelText('Tuesday, shift 2 starts'), {
      target: { value: '12:00' },
    })
    await user.click(screen.getByRole('button', { name: 'Save hours' }))
    expect(await screen.findByText('Overlaps the shift before it')).toBeVisible()
  })
})
