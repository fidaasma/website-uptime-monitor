import StatCard from '../../components/ui/StatCard'
import './DashboardOverview.css'

const REPORTING_RANGES = ['1h', '6h', '24h', '7d', '30d']

const EMPTY_SUMMARY = {
  total_websites: 0,
  up_count: 0,
  slow_count: 0,
  down_count: 0,
  pending_count: 0,
  open_incidents: 0,
  overall_uptime_percentage: null,
  reporting_period: '24h',
  has_sufficient_evidence: false,
}

function DashboardOverview({
  summary,
  reportingRange = '24h',
  onRangeChange,
  isLoading = false,
  error = '',
  onRetry,
}) {
  const data = summary || EMPTY_SUMMARY
  const activePeriod = data.reporting_period || reportingRange

  const formattedUptime =
    data.overall_uptime_percentage !== null &&
    data.overall_uptime_percentage !== undefined
      ? `${Number(data.overall_uptime_percentage).toFixed(2)}%`
      : '—'

  const totalSubtitle =
    data.pending_count > 0
      ? `${data.pending_count} pending first check`
      : 'Active monitored sites'

  const summaryCards = [
    {
      id: 'total',
      label: 'Total Websites',
      value: isLoading && !summary ? '...' : data.total_websites,
      subtitle: totalSubtitle,
      status: 'neutral',
    },
    {
      id: 'up',
      label: 'UP',
      value: isLoading && !summary ? '...' : data.up_count,
      subtitle: 'Responding normally',
      status: 'up',
    },
    {
      id: 'slow',
      label: 'SLOW',
      value: isLoading && !summary ? '...' : data.slow_count,
      subtitle: 'High response latency',
      status: 'slow',
    },
    {
      id: 'down',
      label: 'DOWN',
      value: isLoading && !summary ? '...' : data.down_count,
      subtitle: 'Unreachable or failing',
      status: 'down',
    },
    {
      id: 'open-incidents',
      label: 'Open Incidents',
      value: isLoading && !summary ? '...' : data.open_incidents,
      subtitle:
        data.open_incidents > 0 ? 'Active outages' : 'No active outages',
      status: data.open_incidents > 0 ? 'down' : 'up',
    },
    {
      id: 'uptime',
      label: `Overall Uptime (${activePeriod})`,
      value: isLoading && !summary ? '...' : formattedUptime,
      subtitle: data.has_sufficient_evidence
        ? `Time-based over ${activePeriod}`
        : `Insufficient data (${activePeriod})`,
      status: 'neutral',
    },
  ]

  return (
    <section className="dashboard-overview" aria-label="Website status summary">
      <div className="dashboard-overview__toolbar">
        <span className="dashboard-overview__period-label">
          Uptime reporting period: <strong>{reportingRange}</strong>
        </span>

        {onRangeChange && (
          <div
            className="dashboard-overview__ranges"
            role="group"
            aria-label="Uptime reporting period"
          >
            {REPORTING_RANGES.map((option) => (
              <button
                key={option}
                type="button"
                className={`dashboard-overview__range-btn ${
                  reportingRange === option
                    ? 'dashboard-overview__range-btn--active'
                    : ''
                }`}
                onClick={() => onRangeChange(option)}
              >
                {option}
              </button>
            ))}
          </div>
        )}
      </div>

      {error && (
        <div className="dashboard-overview__error" role="alert">
          <span>{error}</span>
          {onRetry && (
            <button
              type="button"
              className="dashboard-overview__retry-btn"
              onClick={onRetry}
            >
              Retry
            </button>
          )}
        </div>
      )}

      <div className="dashboard-overview__grid">
        {summaryCards.map((card) => (
          <StatCard
            key={card.id}
            label={card.label}
            value={card.value}
            subtitle={card.subtitle}
            status={card.status}
          />
        ))}
      </div>
    </section>
  )
}

export default DashboardOverview