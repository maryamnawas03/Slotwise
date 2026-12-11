import { screen } from '@testing-library/react'
import type { Slot } from '@/api/contract'
import { renderWithQuery } from '@/test/render'
import { DetailsStep } from './details-step'

const alternative: Slot = {
  startsAt: '2026-12-15T05:00:00.000Z',
  endsAt: '2026-12-15T05:45:00.000Z',
  staffIds: ['a'],
}

function setup(props: Partial<React.ComponentProps<typeof DetailsStep>> = {}) {
  const handlers = { onSubmit: vi.fn(), onPickAnother: vi.fn(), onSeeAll: vi.fn() }
  const view = renderWithQuery(
    <DetailsStep
      timeZone="Asia/Colombo"
      startsAt="2026-12-15T04:30:00.000Z"
      isTaken={false}
      alternatives={[alternative]}
      pending={false}
      error={null}
      {...handlers}
      {...props}
    />,
  )
  return { ...view, ...handlers }
}

describe('DetailsStep', () => {
  it('says what is wrong next to each field and does not submit', async () => {
    const { user, onSubmit } = setup()
    await user.type(screen.getByLabelText('Email'), 'maya@')
    await user.click(screen.getByRole('button', { name: 'Confirm booking' }))
    expect(await screen.findByText('Enter your name')).toBeVisible()
    expect(screen.getByLabelText('Email')).toHaveAccessibleDescription(
      'Enter an email address like name@example.com',
    )
    expect(onSubmit).not.toHaveBeenCalled()
  })

  it('submits without a phone number', async () => {
    const { user, onSubmit } = setup()
    await user.type(screen.getByLabelText('Name'), 'Maya Holt')
    await user.type(screen.getByLabelText('Email'), 'maya@mail.example')
    await user.click(screen.getByRole('button', { name: 'Confirm booking' }))
    expect(onSubmit.mock.calls[0]?.[0]).toEqual({
      name: 'Maya Holt',
      email: 'maya@mail.example',
      phone: '',
    })
  })

  it('offers the closest times in salon time when the slot is gone', async () => {
    const { user, onPickAnother } = setup({ isTaken: true })
    expect(screen.getByRole('alert')).toHaveTextContent(/Someone just booked 10:00/)
    expect(screen.getByRole('button', { name: 'Confirm booking' })).toBeDisabled()
    await user.click(screen.getByRole('button', { name: /10:30/ }))
    expect(onPickAnother).toHaveBeenCalledWith(alternative)
  })
})
