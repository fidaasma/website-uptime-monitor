import './StatCard.css'

function StatCard({ label, value, subtitle, status = 'neutral' }) {
  return (
    <article className={`stat-card stat-card--${status}`}>
      <div className="stat-card__header">
        <span className="stat-card__indicator" aria-hidden="true" />
        <h3 className="stat-card__label">{label}</h3>
      </div>

      <p className="stat-card__value">{value}</p>

      {subtitle && <p className="stat-card__subtitle">{subtitle}</p>}
    </article>
  )
}

export default StatCard