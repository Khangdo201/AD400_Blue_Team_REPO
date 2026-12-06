import { screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { renderWithRouter } from '../test/renderWithRouter'
import Priorities from './Priorities'

describe('Priorities', () => {
  it('renders the heading', () => {
    renderWithRouter(<Priorities />, { route: '/priorities' })
    expect(
      screen.getByRole('heading', { level: 1, name: 'My Priorities' }),
    ).toBeInTheDocument()
  })

  it('marks My Priorities as the current page in the nav', () => {
    renderWithRouter(<Priorities />, { route: '/priorities' })
    expect(
      screen.getByRole('link', { name: 'My Priorities' }),
    ).toHaveAttribute('aria-current', 'page')
  })
})
