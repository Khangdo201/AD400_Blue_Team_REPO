import { screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { renderWithRouter } from '../test/renderWithRouter'
import NavBar from './NavBar'

describe('NavBar', () => {
  it('shows the CareerCompare brand', () => {
    renderWithRouter(<NavBar />)
    expect(screen.getByText('CareerCompare')).toBeInTheDocument()
  })

  it('renders the main navigation links', () => {
    renderWithRouter(<NavBar />)
    const nav = screen.getByRole('navigation', { name: /main/i })
    const links = within(nav).getAllByRole('link')
    expect(links.map((link) => link.textContent)).toEqual([
      'Dashboard',
      'My Offers',
      'My Priorities',
    ])
    expect(links.map((link) => link.getAttribute('href'))).toEqual([
      '/',
      '/offers',
      '/priorities',
    ])
  })

  it('marks Dashboard as the current page at /', () => {
    renderWithRouter(<NavBar />, { route: '/' })
    expect(screen.getByRole('link', { name: 'Dashboard' })).toHaveAttribute(
      'aria-current',
      'page',
    )
    expect(screen.getByRole('link', { name: 'My Offers' })).not.toHaveAttribute(
      'aria-current',
    )
  })

  it('marks My Offers as current at /offers', () => {
    renderWithRouter(<NavBar />, { route: '/offers' })
    expect(screen.getByRole('link', { name: 'My Offers' })).toHaveAttribute(
      'aria-current',
      'page',
    )
    expect(screen.getByRole('link', { name: 'Dashboard' })).not.toHaveAttribute(
      'aria-current',
    )
  })

  it('marks My Offers as current at /offers/new', () => {
    renderWithRouter(<NavBar />, { route: '/offers/new' })
    expect(screen.getByRole('link', { name: 'My Offers' })).toHaveAttribute(
      'aria-current',
      'page',
    )
  })
})
