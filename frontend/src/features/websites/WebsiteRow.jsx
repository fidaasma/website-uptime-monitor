import './WebsiteRow.css'

function WebsiteRow({ website }) {
  const statusKey = (website.status || 'UP').toLowerCase()
  const formattedResponseTime =
    website.responseTimeMs !== null && website.responseTimeMs !== undefined
      ? `${website.responseTimeMs} ms`
      : '—'

  return (
    <article className="website-row">
      <div className="website-row__identity">
        <h3 className="website-row__name">{website.name}</h3>
        <a
          className="website-row__url"
          href={website.url}
          target="_blank"
          rel="noopener noreferrer"
        >
          {website.url}
        </a>
      </div>

      <div className="website-row__cell">
        <span className="website-row__mobile-label">Status</span>
        <span className={`status-badge status-badge--${statusKey}`}>
          <span className="status-badge__dot" aria-hidden="true" />
          {website.status}
        </span>
      </div>

      <div className="website-row__cell website-row__metric">
        <span className="website-row__mobile-label">Response Time</span>
        <span>{formattedResponseTime}</span>
      </div>

      <div className="website-row__cell website-row__metric">
        <span className="website-row__mobile-label">Uptime</span>
        <span>{website.uptimePercentage.toFixed(2)}%</span>
      </div>

      <div className="website-row__cell website-row__time">
        <span className="website-row__mobile-label">Last Checked</span>
        <span>{website.lastChecked}</span>
      </div>
    </article>
  )
}

export default WebsiteRow