import { useState } from 'react'
import NavBar from '../components/NavBar'
import './MyPriorities.css'

const factors = [
  { id: 'salary', label: 'Salary', value: 85 },
  { id: 'bonus', label: 'Signing bonus', value: 55 },
  { id: 'equity', label: 'First-year equity', value: 35 },
  { id: 'pto', label: 'Paid time off', value: 70 },
  { id: 'retirement', label: 'Retirement benefits', value: 50 },
  { id: 'learning', label: 'Learning opportunities', value: 90 },


  
  { id: 'flexibility', label: 'Work flexibility', value: 75 },
  { id: 'balance', label: 'Work-life balance', value: 85 },
  { id: 'growth', label: 'Career growth', value: 90 },
  { id: 'security', label: 'Job security', value: 75 },



]

export default function MyPriorities({ onNavigate }) {


  const [priorities, setPriorities] = useState(() => {
    const saved = JSON.parse(
      localStorage.getItem('priorities') || '[]'
    )
  
    return factors.map((factor) =>
      saved.find((item) => item.id === factor.id) || factor
    )
  })

  const [message, setMessage] = useState('')

  function handleChange(id, value) {
    setPriorities((previous) =>
      previous.map((factor) =>
     factor.id === id
    ? { ...factor, value: Number(value) }
       : factor
      )
    )
    setMessage('')
  }

  function handleSave() {
    localStorage.setItem(
      'priorities',
      JSON.stringify(priorities)
    )
    setMessage('Your priorities have been saved!')
  }
  

  function handleReset() {
    const defaults = factors.map((factor) => ({ ...factor }))
  
    localStorage.setItem('priorities', JSON.stringify(defaults))
    setPriorities(defaults)
    setMessage('Default priorities have been restored and saved!')
  }


  
  return (
    <>
      <NavBar
        activePage="My Priorities"
        onNavigate={onNavigate}
      />

      <main className="priorities-page">
        <h2>What matters most to you?</h2>

        <p className="priorities-description">
          Set the importance of each factor.
          Your priorities guide the comparison.
        </p>

     <div className="priorities-card">
     {priorities.map((factor) => (
    <div className="priority-row" key={factor.id}>

     <label htmlFor={factor.id}>
      {factor.label}
       </label>

   <div className="priority-slider">
     <span>Low</span>

    <input
      id={factor.id}
     type="range"
     min="0"
     max="100"
    value={factor.value}
    onChange={(e) =>
     handleChange(factor.id, e.target.value)
    }
     style={{
    background: `linear-gradient(
     to right,
     #087f78 ${factor.value}%,
    #d9e0e6 ${factor.value}%
   )`
   }}
   />

   <span>High</span>
   </div>

   </div>
     ))}
     </div>

   <div className='priority-buttons'>

   <button
   className="save-priorities"
   onClick={handleSave}
   >
   Save Priorities
  </button>


  <button
   className="save-priorities"
   onClick={handleReset}
   >
   Reset to Default
  </button>
  </div>
    <p className="save-message" role="status">
     {message}
    </p>
        </main>
      </>
    )
}