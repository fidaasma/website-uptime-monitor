import { useEffect, useState } from 'react'
import { diagnoseIncident, getIncidentDiagnoses } from '../../services/api'
import './RecentIncidents.css'

function formatDateTime(value, fallback = 'Ongoing') {
  if (!value) return fallback
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return String(value)
  return date.toLocaleString()
}

function RecentIncidents({
  incidents = [],
  isLoading = false,
  error = '',
  onRetry,
}) {
  const [diagnosesByIncident, setDiagnosesByIncident] = useState({})
  const [openDiagnosisIds, setOpenDiagnosisIds] = useState([])
  const [diagnosingIds, setDiagnosingIds] = useState([])
  const [diagnosisErrors, setDiagnosisErrors] = useState({})
  const [showHistoryIds, setShowHistoryIds] = useState([])

  useEffect(() => {
    if (!Array.isArray(incidents) || incidents.length === 0) return

    let isCancelled = false

    async function loadSavedDiagnoses() {
      const results = await Promise.allSettled(
        incidents.map(async (incident) => ({
          id: incident.id,
          diagnoses: await getIncidentDiagnoses(incident.id),
        }))
      )

      if (isCancelled) return

      setDiagnosesByIncident((prev) => {
        const next = { ...prev }
        for (const result of results) {
          if (result.status === 'fulfilled') {
            next[result.value.id] = result.value.diagnoses
          }
        }
        return next
      })
    }

    loadSavedDiagnoses()

    return () => {
      isCancelled = true
    }
  }, [incidents])

  async function runDiagnosis(incidentId) {
    if (diagnosingIds.includes(incidentId)) return

    setDiagnosingIds((prev) => [...prev, incidentId])
    setDiagnosisErrors((prev) => {
      const next = { ...prev }
      delete next[incidentId]
      return next
    })

    try {
      const newDiagnosis = await diagnoseIncident(incidentId)
      setDiagnosesByIncident((prev) => ({
        ...prev,
        [incidentId]: [newDiagnosis, ...(prev[incidentId] || [])],
      }))
      setOpenDiagnosisIds((prev) =>
        prev.includes(incidentId) ? prev : [...prev, incidentId]
      )
    } catch (err) {
      setDiagnosisErrors((prev) => ({
        ...prev,
        [incidentId]: err.message || 'Failed to generate AI diagnosis.',
      }))
    } finally {
      setDiagnosingIds((prev) => prev.filter((id) => id !== incidentId))
    }
  }

  function handleDiagnoseButtonClick(incidentId) {
    const existingDiagnoses = diagnosesByIncident[incidentId] || []
    const isPanelOpen = openDiagnosisIds.includes(incidentId)

    if (existingDiagnoses.length > 0 && !isPanelOpen) {
      setOpenDiagnosisIds((prev) => [...prev, incidentId])
      return
    }

    runDiagnosis(incidentId)
  }

  function handleCloseDiagnosis(incidentId) {
    setOpenDiagnosisIds((prev) => prev.filter((id) => id !== incidentId))
  }

  function toggleHistory(incidentId) {
    setShowHistoryIds((prev) =>
      prev.includes(incidentId)
        ? prev.filter((id) => id !== incidentId)
        : [...prev, incidentId]
    )
  }

  return (
    <section className="recent-incidents" aria-label="Recent incidents">
      <div className="recent-incidents__header">
        <div>
          <h2 className="recent-incidents__title">Recent Incidents</h2>
          <p className="recent-incidents__subtitle">
            Confirmed outages detected from consecutive DOWN checks.
          </p>
        </div>
        <span className="recent-incidents__count">{incidents.length} shown</span>
      </div>

      {error && (
        <div className="recent-incidents__error" role="alert">
          <span>{error}</span>
          {onRetry && (
            <button
              type="button"
              className="recent-incidents__retry-btn"
              onClick={onRetry}
            >
              Retry
            </button>
          )}
        </div>
      )}

      {isLoading ? (
        <div className="recent-incidents__state" role="status">
          Loading recent incidents...
        </div>
      ) : !error && incidents.length === 0 ? (
        <div className="recent-incidents__state" role="status">
          No incidents recorded yet.
        </div>
      ) : incidents.length > 0 ? (
        <div className="recent-incidents__card">
          {incidents.map((incident) => {
            const statusKey = (incident.status || 'OPEN').toLowerCase()
            const diagnoses = diagnosesByIncident[incident.id] || []
            const latestDiagnosis = diagnoses[0] || null
            const previousDiagnoses = diagnoses.slice(1)
            const isDiagnosing = diagnosingIds.includes(incident.id)
            const isPanelOpen = openDiagnosisIds.includes(incident.id)
            const diagnosisError = diagnosisErrors[incident.id] || ''
            const isHistoryOpen = showHistoryIds.includes(incident.id)

            return (
              <article key={incident.id} className="recent-incidents__item">
                <div className="recent-incidents__row">
                  <div className="recent-incidents__identity">
                    <h3 className="recent-incidents__name">
                      {incident.website_name}
                    </h3>
                    <span className="recent-incidents__url">
                      {incident.website_url}
                    </span>
                  </div>

                  <div className="recent-incidents__meta">
                    <span>
                      <strong>Started:</strong>{' '}
                      {formatDateTime(incident.started_at)}
                    </span>
                    <span>
                      <strong>Resolved:</strong>{' '}
                      {formatDateTime(incident.resolved_at, 'Ongoing')}
                    </span>
                  </div>

                  <div className="recent-incidents__actions">
                    <span className={`incident-badge incident-badge--${statusKey}`}>
                      {incident.status}
                    </span>

                    <button
                      type="button"
                      className="recent-incidents__diagnose-btn"
                      onClick={() => handleDiagnoseButtonClick(incident.id)}
                      disabled={isDiagnosing}
                      aria-label={`Run AI diagnosis for ${incident.website_name}`}
                    >
                      {isDiagnosing
                        ? 'Diagnosing...'
                        : latestDiagnosis && isPanelOpen
                          ? 'Re-diagnose'
                          : 'AI Diagnose'}
                    </button>
                  </div>
                </div>

                {diagnosisError && (
                  <div className="recent-incidents__diag-error" role="alert">
                    <span>{diagnosisError}</span>
                    <button
                      type="button"
                      className="recent-incidents__retry-btn"
                      onClick={() => runDiagnosis(incident.id)}
                      disabled={isDiagnosing}
                    >
                      Retry
                    </button>
                  </div>
                )}

                {latestDiagnosis && isPanelOpen && (
                  <div className="recent-incidents__diagnosis">
                    <div className="recent-incidents__diagnosis-header">
                      <span className="recent-incidents__diagnosis-tag">
                        AI Diagnosis
                      </span>

                      <div className="recent-incidents__diagnosis-header-right">
                        <span className="recent-incidents__diagnosis-time">
                          {formatDateTime(latestDiagnosis.created_at, '')}
                        </span>
                        <button
                          type="button"
                          className="recent-incidents__close-btn"
                          onClick={() => handleCloseDiagnosis(incident.id)}
                          aria-label={`Close AI diagnosis for ${incident.website_name}`}
                          title="Close diagnosis"
                        >
                          ✕
                        </button>
                      </div>
                    </div>

                    <p className="recent-incidents__diagnosis-text">
                      <strong>Probable Cause:</strong>{' '}
                      {latestDiagnosis.probable_cause}
                    </p>

                    <p className="recent-incidents__diagnosis-text">
                      <strong>Explanation:</strong>{' '}
                      {latestDiagnosis.explanation}
                    </p>

                    {Array.isArray(latestDiagnosis.suggested_actions) &&
                      latestDiagnosis.suggested_actions.length > 0 && (
                        <div className="recent-incidents__diagnosis-actions">
                          <strong>Suggested Actions:</strong>
                          <ul>
                            {latestDiagnosis.suggested_actions.map(
                              (action, idx) => (
                                <li key={idx}>{action}</li>
                              )
                            )}
                          </ul>
                        </div>
                      )}

                    {previousDiagnoses.length > 0 && (
                      <div className="recent-incidents__history">
                        <button
                          type="button"
                          className="recent-incidents__history-toggle"
                          onClick={() => toggleHistory(incident.id)}
                        >
                          {isHistoryOpen
                            ? `Hide previous diagnoses (${previousDiagnoses.length})`
                            : `Show previous diagnoses (${previousDiagnoses.length})`}
                        </button>

                        {isHistoryOpen && (
                          <div className="recent-incidents__history-list">
                            {previousDiagnoses.map((prevDiag) => (
                              <div
                                key={prevDiag.id}
                                className="recent-incidents__history-item"
                              >
                                <span className="recent-incidents__diagnosis-time">
                                  {formatDateTime(prevDiag.created_at, '')}
                                </span>
                                <p className="recent-incidents__diagnosis-text">
                                  <strong>Probable Cause:</strong>{' '}
                                  {prevDiag.probable_cause}
                                </p>
                                <p className="recent-incidents__diagnosis-text">
                                  <strong>Explanation:</strong>{' '}
                                  {prevDiag.explanation}
                                </p>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </article>
            )
          })}
        </div>
      ) : null}
    </section>
  )
}

export default RecentIncidents