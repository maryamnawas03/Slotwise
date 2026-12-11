import { screen } from '@testing-library/react'
import { renderWithQuery } from '@/test/render'
import { ServiceForm } from './service-form'

function setup(existingNames: string[] = []) {
  return renderWithQuery(
    <ServiceForm
      service={null}
      team={[]}
      existingNames={existingNames}
      business={{ id: 'biz', currency: 'GBP' }}
      onDone={vi.fn()}
    />,
  )
}

describe('ServiceForm examples', () => {
  it('fills everything but the price, and asks for that', async () => {
    const { user } = setup()
    await user.click(screen.getByRole('radio', { name: 'Clinic' }))
    await user.click(screen.getByRole('button', { name: 'Follow-up visit' }))
    expect(screen.getByLabelText('Name')).toHaveValue('Follow-up visit')
    expect(screen.getByLabelText('Length in minutes')).toHaveValue(15)
    expect(screen.getByLabelText('Price in GBP')).toHaveValue(null)
    expect(screen.getByLabelText('Price in GBP')).toHaveFocus()
    await user.click(screen.getByRole('button', { name: 'Add service' }))
    expect(await screen.findByText('Enter a price, or 0 if it is free')).toBeVisible()
  })

  it('remembers the type of business', async () => {
    const { user, unmount } = setup()
    await user.click(screen.getByRole('radio', { name: 'Tutor' }))
    unmount()
    setup(['My renamed lesson'])
    expect(screen.getByRole('radio', { name: 'Tutor' })).toBeChecked()
  })

  it('opens on the matching type and leaves out what is already offered', () => {
    setup(['trial lesson'])
    expect(screen.getByRole('radio', { name: 'Tutor' })).toBeChecked()
    expect(screen.getByRole('button', { name: 'Exam preparation' })).toBeVisible()
    expect(screen.queryByRole('button', { name: 'Trial lesson' })).not.toBeInTheDocument()
  })
})
