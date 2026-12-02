import WebsiteRow from './WebsiteRow'
import { MOCK_WEBSITES } from './mockWebsites'
import './WebsiteList.css'

function WebsiteList({ websites = MOCK_WEBSITES }) {
  return (
    <section className="website-list" aria-label="Monitored websites">
      <div className="website-list__header">
        <div>
          <h2 className="website-list__title">Monitored Websites</h2>
          <p className="website-list__subtitle">
            Showing sample placeholder endpoints until backend monitoring is connected.
          </p>
        </div>
        <span className="website-list__count">{websites.length} total</span>
      </div>

      {websites.length === 0 ? (
        <div className="website-list__empty" role="status">
          <p className="website-list__empty-title">No websites monitored yet</p>
          <p className="website-list__empty-text">
            Monitored websites will appear here once you add your first URL.
          </p>
        </div>
      ) : (
        <div className="website-list__card">
          <div className="website-list__columns" aria-hidden="true">
            <span>Website</span>
            <span>Status</span>
            <span>Response</span>
            <span>Uptime</span>
            <span>Last Checked</span>
          </div>

          <div className="website-list__rows">
            {websites.map((website) => (
              <WebsiteRow key={website.id} website={website} />
            ))}
          </div>
        </div>
      )}
    </section>
  )
}

export default WebsiteList