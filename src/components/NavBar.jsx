import { Link, NavLink } from 'react-router'
import './NavBar.css'

const NAV_ITEMS = [
  { label: 'Dashboard', to: '/', end: true },
  { label: 'My Offers', to: '/offers' },
  { label: 'My Priorities', to: '/priorities' },
]

export default function NavBar() {
  return (
    <header className="navbar">
      <Link className="navbar__brand" to="/">
        CareerCompare
      </Link>
      <nav aria-label="Main">
        <ul className="navbar__links">
          {NAV_ITEMS.map(({ label, to, end }) => (
            <li key={label}>
              <NavLink className="navbar__link" to={to} end={end}>
                {label}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
    </header>
  )
}
