import { useCallback, useEffect, useState } from 'react'
import Header from './components/layout/Header'
import ConfirmDialog from './components/ui/ConfirmDialog'
import DashboardOverview from './features/dashboard/DashboardOverview'
import ResponseTimeChart from './features/dashboard/ResponseTimeChart'
import AddWebsiteForm from './features/websites/AddWebsiteForm'
import WebsiteList from './features/websites/WebsiteList'
import RecentIncidents from './features/incidents/RecentIncidents'
import {
  checkWebsite,
  createWebsite,
  deleteWebsite,
  getDashboardSummary,
  getRecentIncidents,
  getWebsites,
} from './services/api'

function App() {
  const [reportingRange, setReportingRange] = useState('24h')

  const [websites, setWebsites] = useState([])
  const [isLoading, setIsLoading] = useState(true)
  const [apiError, setApiError] = useState('')
  const [statusMessage, setStatusMessage] = useState('')
  const [checkingIds, setCheckingIds] = useState([])
  const [removingId, setRemovingId] = useState(null)
  const [websiteToRemove, setWebsiteToRemove] = useState(null)

  const [summary, setSummary] = useState(null)
  const [isSummaryLoading, setIsSummaryLoading] = useState(true)
  const [summaryError, setSummaryError] = useState('')

  const [recentIncidents, setRecentIncidents] = useState([])
  const [isIncidentsLoading, setIsIncidentsLoading] = useState(true)
  const [incidentsError, setIncidentsError] = useState('')

  const [chartRefreshTarget, setChartRefreshTarget] = useState(null)

  useEffect(() => {
    if (!statusMessage) return
    const timer = setTimeout(() => setStatusMessage(''), 3500)
    return () => clearTimeout(timer)
  }, [statusMessage])

  useEffect(() => {
    if (!apiError) return
    const timer = setTimeout(() => setApiError(''), 5000)
    return () => clearTimeout(timer)
  }, [apiError])

  const loadWebsites = useCallback(async () => {
    setIsLoading(true)
    setApiError('')
    try {
      const data = await getWebsites(reportingRange)
      setWebsites(data)
    } catch (error) {
      setApiError(error.message || 'Failed to load websites.')
    } finally {
      setIsLoading(false)
    }
  }, [reportingRange])

  const loadSummary = useCallback(async () => {
    setIsSummaryLoading(true)
    setSummaryError('')
    try {
      const data = await getDashboardSummary(reportingRange)
      setSummary(data)
    } catch (error) {
      setSummaryError(error.message || 'Failed to load dashboard summary.')
    } finally {
      setIsSummaryLoading(false)
    }
  }, [reportingRange])

  const loadRecentIncidents = useCallback(async () => {
    setIsIncidentsLoading(true)
    setIncidentsError('')
    try {
      const data = await getRecentIncidents(5)
      setRecentIncidents(data)
    } catch (error) {
      setIncidentsError(error.message || 'Failed to load recent incidents.')
    } finally {
      setIsIncidentsLoading(false)
    }
  }, [])

  useEffect(() => {
    loadWebsites()
    loadSummary()
  }, [loadWebsites, loadSummary])

  useEffect(() => {
    loadRecentIncidents()
  }, [loadRecentIncidents])

  async function handleAddWebsite(websiteInput) {
    setStatusMessage('')
    setApiError('')
    await createWebsite(websiteInput)
    await Promise.all([loadWebsites(), loadSummary(), loadRecentIncidents()])
  }

  async function handleCheckWebsite(websiteId, websiteName) {
    if (checkingIds.includes(websiteId)) return

    setApiError('')
    setStatusMessage('')
    setCheckingIds((prev) => [...prev, websiteId])

    try {
      const checkResult = await checkWebsite(websiteId)

      await Promise.all([
        loadWebsites(),
        loadSummary(),
        loadRecentIncidents(),
      ])

      setChartRefreshTarget({ websiteId, timestamp: Date.now() })

      const latencyText =
        checkResult?.response_time_ms !== null &&
        checkResult?.response_time_ms !== undefined
          ? ` (${checkResult.response_time_ms} ms)`
          : ''

      setStatusMessage(
        `Checked "${websiteName}": ${checkResult?.status || 'DONE'}${latencyText}.`
      )
    } catch (error) {
      setApiError(error.message || `Failed to check "${websiteName}".`)
    } finally {
      setCheckingIds((prev) => prev.filter((id) => id !== websiteId))
    }
  }

  async function handleConfirmRemove() {
    if (!websiteToRemove || removingId !== null) return

    const { id, name } = websiteToRemove
    setApiError('')
    setStatusMessage('')
    setRemovingId(id)

    try {
      await deleteWebsite(id)
      setWebsiteToRemove(null)
      await Promise.all([loadWebsites(), loadSummary(), loadRecentIncidents()])
      setStatusMessage(`Removed "${name}" from monitored websites.`)
    } catch (error) {
      setWebsiteToRemove(null)
      setApiError(error.message || 'Failed to remove website.')
    } finally {
      setRemovingId(null)
    }
  }

  return (
    <main>
      <Header />

      <section>
        <h2>Dashboard</h2>
        <p>Track availability, response times and failures.</p>
      </section>

      <DashboardOverview
        summary={summary}
        reportingRange={reportingRange}
        onRangeChange={setReportingRange}
        isLoading={isSummaryLoading}
        error={summaryError}
        onRetry={loadSummary}
      />

      <ResponseTimeChart
        websites={websites}
        refreshTarget={chartRefreshTarget}
      />

      <AddWebsiteForm
        existingWebsites={websites}
        onAddWebsite={handleAddWebsite}
      />

      <WebsiteList
        websites={websites}
        reportingRange={reportingRange}
        isLoading={isLoading}
        error={apiError}
        statusMessage={statusMessage}
        checkingIds={checkingIds}
        removingId={removingId}
        onRetry={loadWebsites}
        onCheckWebsite={handleCheckWebsite}
        onRequestRemove={(id, name, url) =>
          setWebsiteToRemove({ id, name, url })
        }
      />

      <RecentIncidents
        incidents={recentIncidents}
        isLoading={isIncidentsLoading}
        error={incidentsError}
        onRetry={loadRecentIncidents}
      />

      <ConfirmDialog
        isOpen={Boolean(websiteToRemove)}
        title="Remove Website"
        message={
          websiteToRemove
            ? `Remove "${websiteToRemove.name}" (${websiteToRemove.url})?`
            : ''
        }
        detail="Removing this website stops future monitoring checks, while preserving its historical monitoring checks, incidents, and diagnoses."
        confirmLabel="Remove"
        cancelLabel="Cancel"
        isConfirming={removingId !== null}
        onConfirm={handleConfirmRemove}
        onCancel={() => setWebsiteToRemove(null)}
      />
    </main>
  )
}

export default App