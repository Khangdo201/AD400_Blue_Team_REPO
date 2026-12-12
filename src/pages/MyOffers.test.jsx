import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { renderWithRouter } from '../test/renderWithRouter'
import {
  establishedCorpOffer,
  techStartupOffer,
} from '../test/mockOffers'
import MyOffers from './MyOffers'

const OFFERS = [techStartupOffer, establishedCorpOffer]

describe('MyOffers', () => {
  it('renders the navigation with My Offers active', () => {
    renderWithRouter(<MyOffers offers={OFFERS} />, { route: '/offers' })
    expect(screen.getByRole('link', { name: 'My Offers' })).toHaveAttribute(
      'aria-current',
      'page',
    )
  })

  it('lists each saved offer with its company name', () => {
    renderWithRouter(<MyOffers offers={OFFERS} />)
    const list = screen.getByRole('list', { name: /saved offers/i })
    const items = within(list).getAllByRole('listitem')

    expect(items).toHaveLength(2)
    expect(within(items[0]).getByText('Tech Startup')).toBeInTheDocument()
    expect(within(items[1]).getByText('Established Corporation')).toBeInTheDocument()
    expect(within(items[0]).getByText('$120,000')).toBeInTheDocument()
    expect(within(items[1]).getByText('$135,000')).toBeInTheDocument()
  })

  it('calls onSelectOffer with the clicked offer', async () => {
    const user = userEvent.setup()
    const onSelectOffer = vi.fn()
    renderWithRouter(<MyOffers offers={OFFERS} onSelectOffer={onSelectOffer} />)

    await user.click(
      screen.getByRole('button', { name: /^established corporation/i }),
    )

    expect(onSelectOffer).toHaveBeenCalledTimes(1)
    expect(onSelectOffer).toHaveBeenCalledWith(establishedCorpOffer)
  })

  it('shows the full offer form prefilled for the selected offer', async () => {
    const user = userEvent.setup()
    const onSaveOffer = vi.fn()
    renderWithRouter(
      <MyOffers
        offers={OFFERS}
        selectedOffer={{ ...establishedCorpOffer, id: 7 }}
        onSaveOffer={onSaveOffer}
        onCancelEdit={vi.fn()}
      />,
      { route: '/offers' },
    )

    expect(
      screen.getByRole('region', { name: 'Edit job offer' }),
    ).toBeInTheDocument()
    expect(screen.getByLabelText(/pto/i)).toHaveValue(25)
    expect(screen.getByLabelText(/learning opportunities/i)).toHaveValue(
      establishedCorpOffer.learningOpportunities,
    )

    await user.click(screen.getByRole('button', { name: /save changes/i }))

    expect(onSaveOffer).toHaveBeenCalledWith(
      expect.objectContaining({ id: 7, ptoDays: 25 }),
    )
  })

  it('tells the user to add an offer when none are saved', () => {
    renderWithRouter(<MyOffers offers={[]} />)

    expect(
      screen.getByText(/haven't saved any offers yet/i),
    ).toBeInTheDocument()
    expect(screen.getByText(/add one to get started/i)).toBeInTheDocument()
    expect(
      screen.queryByRole('list', { name: /saved offers/i }),
    ).not.toBeInTheDocument()
  })

  it('forwards Add Offer clicks to onAddOffer', async () => {
    const user = userEvent.setup()
    const onAddOffer = vi.fn()
    renderWithRouter(<MyOffers offers={OFFERS} onAddOffer={onAddOffer} />)

    await user.click(screen.getByRole('button', { name: /add offer/i }))

    expect(onAddOffer).toHaveBeenCalledTimes(1)
  })

  it('toggles the comparison checkmark on a card', async () => {
    const user = userEvent.setup()
    renderWithRouter(<MyOffers offers={OFFERS} />)
    const toggle = screen.getByRole('button', {
      name: /select tech startup for comparison/i,
    })

    expect(toggle).toHaveAttribute('aria-pressed', 'false')
    expect(toggle).toHaveTextContent('Select for comparison')

    await user.click(toggle)
    expect(toggle).toHaveAttribute('aria-pressed', 'true')
    expect(toggle).toHaveTextContent('Selected for comparison')

    await user.click(toggle)
    expect(toggle).toHaveAttribute('aria-pressed', 'false')
    expect(toggle).toHaveTextContent('Select for comparison')
  })

  it('limits comparison selection to two offers', async () => {
    const user = userEvent.setup()
    const thirdOffer = {
      ...techStartupOffer,
      companyName: 'Third Company',
      salary: 95000,
    }
    renderWithRouter(<MyOffers offers={[...OFFERS, thirdOffer]} />)

    await user.click(
      screen.getByRole('button', {
        name: /select tech startup for comparison/i,
      }),
    )
    await user.click(
      screen.getByRole('button', {
        name: /select established corporation for comparison/i,
      }),
    )
    const third = screen.getByRole('button', {
      name: /select third company for comparison/i,
    })
    await user.click(third)

    expect(third).toHaveAttribute('aria-pressed', 'false')
    expect(
      screen.getByRole('button', {
        name: /select tech startup for comparison/i,
      }),
    ).toHaveAttribute('aria-pressed', 'true')
    expect(
      screen.getByRole('button', {
        name: /select established corporation for comparison/i,
      }),
    ).toHaveAttribute('aria-pressed', 'true')
  })

  it('enables compare at two selections and calls onCompare', async () => {
    const user = userEvent.setup()
    const onCompare = vi.fn()
    renderWithRouter(<MyOffers offers={OFFERS} onCompare={onCompare} />)
    const compare = screen.getByRole('button', { name: /^compare/i })

    expect(compare).toBeDisabled()

    await user.click(
      screen.getByRole('button', {
        name: /select tech startup for comparison/i,
      }),
    )
    expect(compare).toBeDisabled()

    await user.click(
      screen.getByRole('button', {
        name: /select established corporation for comparison/i,
      }),
    )
    expect(compare).toBeEnabled()

    await user.click(compare)
    expect(onCompare).toHaveBeenCalledTimes(1)
    expect(onCompare).toHaveBeenCalledWith([
      techStartupOffer,
      establishedCorpOffer,
    ])
  })
})
