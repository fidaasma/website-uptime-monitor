import WebsiteRow from './WebsiteRow'
import './WebsiteList.css'

function WebsiteList({
  websites = [],
  reportingRange = '24h',
  isLoading = false,
  error = '',
  statusMessage = '',
  checkingIds = [],
  removingId = null,
  onRetry,
  onCheckWebsite,
  onRequestRemove,
}) {
  return (
    <section className="website-list" aria-label="Monitored websites">
      <div className="website-list__header">
        <div>
          <h2 className="website-list__title">Monitored Websites</h2>
          <p className="website-list__subtitle">
            Live status, response latency, and time-based uptime ({reportingRange} window).
          </p>
        </div>
        <span className="website-list__count">{websites.length} total</span>
      </div>

      {statusMessage && (
        <p className="website-list__banner website-list__banner--success" role="status">
          {statusMessage}
        </p>
      )}

      {error && (
        <div className="website-list__banner website-list__banner--error" role="alert">
          <span>{error}</span>
          {onRetry && (
            <button
              type="button"
              className="website-list__retry-btn"
              onClick={onRetry}
            >
              Retry
            </button>
          )}
        </div>
      )}

      {isLoading ? (
        <div className="website-list__state" role="status">
          <p className="website-list__state-title">Loading websites...</p>
          <p className="website-list__state-text">
            Fetching monitored websites from the server.
          </p>
        </div>
      ) : !error && websites.length === 0 ? (
        <div className="website-list__empty" role="status">
          <p className="website-list__empty-title">No websites monitored yet</p>
          <p className="website-list__empty-text">
            Use the Add Website form above to add your first URL.
          </p>
        </div>
      ) : websites.length > 0 ? (
        <div className="website-list__card">
          <div className="website-list__columns" aria-hidden="true">
            <span className="website-list__col website-list__col--left">Website</span>
            <span className="website-list__col website-list__col--center">Status</span>
            <span className="website-list__col website-list__col--center">Response</span>
            <span className="website-list__col website-list__col--center">
              Uptime ({reportingRange})
            </span>
            <span className="website-list__col website-list__col--center">Last Checked</span>
            <span className="website-list__col website-list__col--center">Actions</span>
          </div>

          <div className="website-list__rows">
            {websites.map((website) => (
              <WebsiteRow
                key={website.id}
                website={website}
                onCheck={onCheckWebsite}
                onRequestRemove={onRequestRemove}
                isChecking={checkingIds.includes(website.id)}
                isRemoving={removingId === website.id}
              />
            ))}
          </div>
        </div>
      ) : null}
    </section>
  )
}

export default WebsiteList