import './StepCard.css'

export default function StepCard({ step, title, description, onClick}) {
  return (
    <li className="step-card">
      <button
      type='button'
      className='step-card-button'
      onClick={onClick}
    
      >
        
      <span className="step-card__badge" aria-hidden="true">
        {step}
      </span>
      <span className="step-card__title">{title}</span>
      <span className="step-card__description">{description}</span>

      </button>
    </li>
  )
}
