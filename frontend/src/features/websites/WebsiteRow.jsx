import './WebsiteRow.css'

function formatLastChecked(value) {
  if (!value) return 'Not checked yet'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return String(value)
  return date.toLocaleString()
}

function WebsiteRow({
  website,
  onCheck,
  onRequestRemove,
  isChecking = false,
  isRemoving = false,
}) {
  const status = website.status || 'PENDING'
  const statusKey = status.toLowerCase()

  const responseTime = website.response_time_ms ?? website.responseTimeMs ?? null
  const formattedResponseTime =
    responseTime !== null && responseTime !== undefined
      ? `${responseTime} ms`
      : '—'

  const uptime = website.uptime_percentage ?? website.uptimePercentage ?? null
  const formattedUptime =
    uptime !== null && uptime !== undefined
      ? `${Number(uptime).toFixed(2)}%`
      : '—'

  const lastChecked = formatLastChecked(
    website.last_checked ?? website.lastChecked ?? null
  )

  function handleCheckClick() {
    if (isChecking || isRemoving) return
    if (onCheck) {
      onCheck(website.id, website.name)
    }
  }

  function handleRemoveClick() {
    if (isRemoving || isChecking) return
    if (onRequestRemove) {
      onRequestRemove(website.id, website.name, website.url)
    }
  }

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
          {status}
        </span>
      </div>

      <div className="website-row__cell website-row__metric">
        <span className="website-row__mobile-label">Response Time</span>
        <span>{formattedResponseTime}</span>
      </div>

      <div className="website-row__cell website-row__metric">
        <span className="website-row__mobile-label">Uptime</span>
        <span>{formattedUptime}</span>
      </div>

      <div className="website-row__cell website-row__time">
        <span className="website-row__mobile-label">Last Checked</span>
        <span>{lastChecked}</span>
      </div>

      <div className="website-row__cell website-row__actions">
        <button
          type="button"
          className="website-row__check-btn"
          onClick={handleCheckClick}
          disabled={isChecking || isRemoving}
          aria-label={`Check ${website.name} now`}
        >
          {isChecking ? 'Checking...' : 'Check Now'}
        </button>

        <button
          type="button"
          className="website-row__remove-btn"
          onClick={handleRemoveClick}
          disabled={isRemoving || isChecking}
          aria-label={`Remove ${website.name}`}
        >
          {isRemoving ? 'Removing...' : 'Remove'}
        </button>
      </div>
    </article>
  )
}

export default WebsiteRow