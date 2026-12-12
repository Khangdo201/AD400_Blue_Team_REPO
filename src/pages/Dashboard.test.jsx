
import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useLocation } from 'react-router'
import { describe, expect, it, vi } from 'vitest'
import { renderWithRouter } from '../test/renderWithRouter'
import Dashboard from './Dashboard'

function PathnameProbe() {
  const { pathname } = useLocation()
  return <output data-testid="pathname">{pathname}</output>
}

describe('Dashboard', () => {
  it('renders the navigation with Dashboard active', () => {
    renderWithRouter(<Dashboard />)
    expect(screen.getByRole('link', { name: 'Dashboard' })).toHaveAttribute(
      'aria-current',
      'page',
    )
  })

  it('renders the hero heading', () => {
    renderWithRouter(<Dashboard />)
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(
      /compare your offers/i,
    )
  })

  it('renders the "Everything you need to decide" section', () => {
    renderWithRouter(<Dashboard />)
    expect(
      screen.getByRole('heading', {
        level: 2,
        name: 'Everything you need to decide',
      }),
    ).toBeInTheDocument()
  })

  it('renders the three steps in order', () => {
    renderWithRouter(<Dashboard />)
    const list = screen.getByRole('list', { name: /steps/i })
    const items = within(list).getAllByRole('listitem')

    expect(items).toHaveLength(3)

    expect(
      within(items[0]).getByRole('button', { name: /^Add Offer/i })
    ).toBeInTheDocument()

    expect(
      within(items[1]).getByRole('button', { name: /^View My Offers/i })
    ).toBeInTheDocument()

    expect(
      within(items[2]).getByRole('button', { name: /^Set Priorities/i })
    ).toBeInTheDocument()

    expect(within(items[0]).getByText('Enter compensation and benefits.')).toBeInTheDocument()
    expect(within(items[1]).getByText('Review and manage saved offers.')).toBeInTheDocument()
    expect(within(items[2]).getByText('Choose what matters most to you.')).toBeInTheDocument()
  })

  it('forwards Add Job Offer clicks to onAddOffer', async () => {
    const user = userEvent.setup()
    const onAddOffer = vi.fn()
    renderWithRouter(<Dashboard onAddOffer={onAddOffer} />)

    await user.click(screen.getByRole('button', { name: /add job offer/i }))

    expect(onAddOffer).toHaveBeenCalledTimes(1)
  })

  it('navigates to each step card route', async () => {
    const user = userEvent.setup()
    renderWithRouter(
      <>
        <Dashboard />
        <PathnameProbe />
      </>,
    )

    const items = within(
      screen.getByRole('list', { name: /steps/i }),
    ).getAllByRole('listitem')

    await user.click(
      within(items[0]).getByRole('button', { name: /^Add Offer/i }),
    )
    expect(screen.getByTestId('pathname')).toHaveTextContent('/offers/new')

    await user.click(
      within(items[1]).getByRole('button', { name: /^View My Offers/i }),
    )
    expect(screen.getByTestId('pathname')).toHaveTextContent('/offers')

    await user.click(
      within(items[2]).getByRole('button', { name: /^Set Priorities/i }),
    )
    expect(screen.getByTestId('pathname')).toHaveTextContent('/priorities')
  })
})
