import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import App from './App'
import { renderWithRouter } from './test/renderWithRouter'

async function fillRequiredFields(user) {
  await user.type(screen.getByLabelText(/company name/i), 'Company A')
  await user.type(screen.getByLabelText(/job title/i), 'Junior Developer')
  await user.type(screen.getByLabelText(/annual salary/i), '85000')
}

describe('App', () => {
  it('renders the dashboard by default', () => {
    renderWithRouter(<App />)

    expect(
      screen.getByRole('heading', { name: /everything you need to decide/i }),
    ).toBeInTheDocument()
  })

  it('shows the add offer page when Add Job Offer is clicked', async () => {
    const user = userEvent.setup()
    renderWithRouter(<App />)

    await user.click(screen.getByRole('button', { name: /add job offer/i }))

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Add Job Offer' }),
    ).toBeInTheDocument()
  })

  it('shows My Offers after saving an offer', async () => {
    const user = userEvent.setup()
    renderWithRouter(<App />)

    await user.click(screen.getByRole('button', { name: /add job offer/i }))
    await fillRequiredFields(user)
    await user.click(screen.getByRole('button', { name: /save offer/i }))

    expect(await screen.findByText('Company A')).toBeInTheDocument()
    expect(screen.getByText('Tech Startup')).toBeInTheDocument()
    expect(screen.getByText('Established Corporation')).toBeInTheDocument()
  })

  it('returns to the dashboard when the form is cancelled', async () => {
    const user = userEvent.setup()
    renderWithRouter(<App />)

    await user.click(screen.getByRole('button', { name: /add job offer/i }))
    await user.click(await screen.findByRole('button', { name: /cancel/i }))

    expect(
      await screen.findByRole('heading', { name: /everything you need to decide/i }),
    ).toBeInTheDocument()
  })

  it('shows My Job Offers when loaded at /offers', () => {
    renderWithRouter(<App />, { route: '/offers' })

    expect(
      screen.getByRole('heading', { level: 1, name: /my job offers/i }),
    ).toBeInTheDocument()
  })

  it('shows Add Job Offer when loaded at /offers/new', () => {
    renderWithRouter(<App />, { route: '/offers/new' })

    expect(
      screen.getByRole('heading', { level: 1, name: 'Add Job Offer' }),
    ).toBeInTheDocument()
  })

  it('shows My Priorities when loaded at /priorities', () => {
    renderWithRouter(<App />, { route: '/priorities' })

    expect(
      screen.getByRole('heading', {
  level: 2,
  name: 'What matters most to you?'
})
    ).toBeInTheDocument()
  })

  it('shows the dashboard for an unknown route', () => {
    renderWithRouter(<App />, { route: '/nope' })

    expect(
      screen.getByRole('heading', { name: /everything you need to decide/i }),
    ).toBeInTheDocument()
  })

  it('navigates to My Offers via the nav bar', async () => {
    const user = userEvent.setup()
    renderWithRouter(<App />)

    await user.click(screen.getByRole('link', { name: 'My Offers' }))

    expect(
      await screen.findByRole('heading', { level: 1, name: /my job offers/i }),
    ).toBeInTheDocument()
  })

  it('navigates to My Offers via the step card', async () => {
    const user = userEvent.setup()
    renderWithRouter(<App />)

    await user.click(
      screen.getByRole('button', { name: /^View My Offers/i }),
    )

    expect(
      await screen.findByRole('heading', { level: 1, name: /my job offers/i }),
    ).toBeInTheDocument()
  })

  it('navigates to My Priorities via the step card', async () => {
    const user = userEvent.setup()
    renderWithRouter(<App />)

    await user.click(
      screen.getByRole('button', { name: /^Set Priorities/i }),
    )

    expect(
      await screen.findByRole('heading', {
        level: 2,
        name: 'What matters most to you?',
      }),
    ).toBeInTheDocument()
  })

  it('clears the offer editor when navigating away and back', async () => {
    const user = userEvent.setup()
    renderWithRouter(<App />, { route: '/offers' })

    await user.click(screen.getAllByRole('button', { name: 'Edit' })[0])
    expect(
      await screen.findByRole('region', { name: 'Edit job offer' }),
    ).toBeInTheDocument()

    await user.click(screen.getByRole('link', { name: 'Dashboard' }))
    await user.click(await screen.findByRole('link', { name: 'My Offers' }))

    expect(
      await screen.findByRole('heading', { level: 1, name: /my job offers/i }),
    ).toBeInTheDocument()
    expect(
      screen.queryByRole('region', { name: 'Edit job offer' }),
    ).not.toBeInTheDocument()
  })
})
