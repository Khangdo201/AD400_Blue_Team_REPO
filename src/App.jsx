import { useState } from 'react'
import { Navigate, Route, Routes, useLocation, useNavigate } from 'react-router'
import AddOffer from './pages/AddOffer'
import Dashboard from './pages/Dashboard'
import MyOffers from './pages/MyOffers'
import Priorities from './pages/Priorities'
import { mockOffers } from './test/mockOffers'
import MyPriorities from './pages/MyPriorities'

const SAVED_OFFERS = mockOffers.map((mock, index) => ({
  ...mock.expected,
  id: index + 1,
}))

export default function App() {
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const [offers, setOffers] = useState(SAVED_OFFERS)
  const [selectedOffer, setSelectedOffer] = useState(null)
  const [addingOffer, setAddingOffer] = useState(false)
  const [prevPathname, setPrevPathname] = useState(pathname)

  if (pathname !== prevPathname) {
    setPrevPathname(pathname)
    setSelectedOffer(null)
    setAddingOffer(false)
  }

  function saveNewOffer(offer) {
    setOffers((previous) => [
      ...previous,
      { ...offer, id: crypto.randomUUID() },
    ])
    navigate('/offers')
  }

  function saveOffer(offer) {
    if (offer.id != null) {
      setOffers((previous) =>
        previous.map((item) =>
          item.id === offer.id ? offer : item
        )
      )
    } else {
      setOffers((previous) => [
        ...previous,
        { ...offer, id: crypto.randomUUID() },
      ])
    }

    setSelectedOffer(null)
    setAddingOffer(false)
  }

  function deleteOffer(id) {
    setOffers((previous) =>
      previous.filter((offer) => offer.id !== id)
    )
    setSelectedOffer(null)
  }

  return (
    <Routes>
      <Route
        path="/"
        element={
          <Dashboard
            onAddOffer={() => navigate('/offers/new')}
            offers={offers}
          />
        }
      />
      <Route
        path="/offers"
        element={
          <MyOffers
            offers={offers}
            onSelectOffer={setSelectedOffer}
            selectedOffer={selectedOffer}
            addingOffer={addingOffer}
            onAddOffer={() => {
              setSelectedOffer(null)
              setAddingOffer(true)
            }}
            onSaveOffer={saveOffer}
            onDeleteOffer={deleteOffer}
            onCancelEdit={() => {
              setSelectedOffer(null)
              setAddingOffer(false)
            }}
          />
        }
      />
      <Route
        path="/offers/new"
        element={
          <AddOffer
            onSave={saveNewOffer}
            onCancel={() => navigate('/')}
          />
        }
      />
      <Route path="/priorities" element={<Priorities />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}
