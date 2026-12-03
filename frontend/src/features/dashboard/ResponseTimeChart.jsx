import { useCallback, useEffect, useState } from 'react'
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { getWebsiteResponseTimes } from '../../services/api'
import './ResponseTimeChart.css'

const TIME_RANGES = ['1h', '6h', '24h', '7d', '30d']

function formatTimeLabel(isoString) {
  const date = new Date(isoString)
  if (Number.isNaN(date.getTime())) return isoString
  return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
}

function formatFullTimestamp(isoString) {
  const date = new Date(isoString)
  if (Number.isNaN(date.getTime())) return isoString
  return date.toLocaleString()
}

function CustomTooltip({ active, payload }) {
  if (!active || !payload || payload.length === 0) return null

  const point = payload[0].payload
  return (
    <div className="response-chart__tooltip">
      <p className="response-chart__tooltip-time">
        {formatFullTimestamp(point.checked_at)}
      </p>
      <p className="response-chart__tooltip-metric">
        Status: <strong>{point.status}</strong>
      </p>
      <p className="response-chart__tooltip-metric">
        Latency:{' '}
        <strong>
          {point.response_time_ms !== null && point.response_time_ms !== undefined
            ? `${point.response_time_ms} ms`
            : 'Unavailable'}
        </strong>
      </p>
    </div>
  )
}

function ResponseTimeChart({ websites = [], refreshTarget = null }) {
  const [selectedWebsiteId, setSelectedWebsiteId] = useState('')
  const [range, setRange] = useState('24h')
  const [points, setPoints] = useState([])
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (websites.length === 0) {
      setSelectedWebsiteId('')
      setPoints([])
      setError('')
      return
    }

    const stillExists = websites.some(
      (site) =>
        site.id !== null &&
        site.id !== undefined &&
        String(site.id) === String(selectedWebsiteId)
    )

    if (!stillExists) {
      const firstValidWebsite = websites.find(
        (site) =>
          site.id !== null &&
          site.id !== undefined &&
          /^[1-9][0-9]*$/.test(String(site.id))
      )

      setSelectedWebsiteId(
        firstValidWebsite ? String(firstValidWebsite.id) : ''
      )
    }
  }, [websites, selectedWebsiteId])

  const loadHistory = useCallback(async () => {
    if (!/^[1-9][0-9]*$/.test(String(selectedWebsiteId))) {
      setPoints([])
      return
    }

    setIsLoading(true)
    setError('')

    try {
      const data = await getWebsiteResponseTimes(selectedWebsiteId, range)
      setPoints(data?.points || [])
    } catch (err) {
      setError(err.message || 'Failed to load response-time history.')
    } finally {
      setIsLoading(false)
    }
  }, [selectedWebsiteId, range])

  useEffect(() => {
    loadHistory()
  }, [loadHistory])
  useEffect(() => {
    if (
      refreshTarget &&
      selectedWebsiteId &&
      String(refreshTarget.websiteId) === String(selectedWebsiteId)
    ) {
      loadHistory()
    }
  }, [refreshTarget, selectedWebsiteId, loadHistory])

  const chartData = points.map((pt) => ({
    ...pt,
    timeLabel: formatTimeLabel(pt.checked_at),
  }))

  return (
    <section className="response-chart" aria-label="Response time history">
      <div className="response-chart__header">
        <div>
          <h2 className="response-chart__title">Response Time History</h2>
          <p className="response-chart__subtitle">
            Latency in milliseconds for recorded checks (gaps indicate failed checks).
          </p>
        </div>

        {websites.length > 0 && (
          <div className="response-chart__controls">
            <select
              className="response-chart__select"
              aria-label="Select website"
              value={selectedWebsiteId}
              onChange={(e) => setSelectedWebsiteId(e.target.value)}
            >
              {websites.map((site) => (
                <option key={site.id} value={String(site.id)}>
                  {site.name}
                </option>
              ))}
            </select>

            <div className="response-chart__ranges" role="group" aria-label="Time range">
              {TIME_RANGES.map((option) => (
                <button
                  key={option}
                  type="button"
                  className={`response-chart__range-btn ${
                    range === option ? 'response-chart__range-btn--active' : ''
                  }`}
                  onClick={() => setRange(option)}
                >
                  {option}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      <div className="response-chart__card">
        {websites.length === 0 ? (
          <div className="response-chart__state">
            Add a website to view response-time history.
          </div>
        ) : error ? (
          <div className="response-chart__error" role="alert">
            <span>{error}</span>
            <button
              type="button"
              className="response-chart__retry-btn"
              onClick={loadHistory}
            >
              Retry
            </button>
          </div>
        ) : isLoading ? (
          <div className="response-chart__state" role="status">
            Loading response-time history...
          </div>
        ) : chartData.length === 0 ? (
          <div className="response-chart__state" role="status">
            No checks recorded in the last {range}.
          </div>
        ) : (
          <div className="response-chart__canvas">
            <ResponsiveContainer width="100%" height={280}>
              <AreaChart
                data={chartData}
                margin={{ top: 12, right: 16, left: 0, bottom: 4 }}
              >
                <defs>
                  <linearGradient id="latencyFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.35} />
                    <stop offset="95%" stopColor="#3b82f6" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid
                  strokeDasharray="3 3"
                  stroke="rgba(148, 163, 184, 0.2)"
                />
                <XAxis
                  dataKey="timeLabel"
                  tick={{ fontSize: 12, fill: '#9ca3af' }}
                  minTickGap={24}
                />
                <YAxis
                  unit=" ms"
                  tick={{ fontSize: 12, fill: '#9ca3af' }}
                  width={62}
                />
                <Tooltip content={<CustomTooltip />} />
                <Area
                  type="monotone"
                  dataKey="response_time_ms"
                  stroke="#3b82f6"
                  strokeWidth={2}
                  fill="url(#latencyFill)"
                  connectNulls={false}
                  dot={{ r: 3, fill: '#3b82f6' }}
                  activeDot={{ r: 5 }}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>
    </section>
  )
}

export default ResponseTimeChart