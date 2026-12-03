import { AppError } from '../../utils/appError.js'
import {
  aggregateOverallUptime,
  calculateWebsiteUptimeMetrics,
  getRangeWindow,
} from '../../utils/uptimeCalculator.js'
import {
  findActiveWebsiteById,
  findChecksForActiveWebsitesInWindow,
} from '../websites/websites.repository.js'
import { groupChecksByWebsiteId } from '../websites/websites.service.js'
import {
  countOpenIncidents,
  findActiveWebsitesLatestStatus,
  findChecksForSingleWebsiteInWindow,
  findRecentIncidents,
  findResponseTimeHistory,
} from './dashboard.repository.js'

export async function getDashboardSummary(options = {}) {
  const range = options.range || '24h'
  const nowMs = options.nowMs ?? Date.now()
  const { windowStartMs, windowEndMs } = getRangeWindow(range, nowMs)

  const fetchLatestStatuses =
    options.findActiveWebsitesLatestStatus || findActiveWebsitesLatestStatus
  const fetchOpenIncidents = options.countOpenIncidents || countOpenIncidents
  const fetchChecks =
    options.findChecksForActiveWebsitesInWindow ||
    findChecksForActiveWebsitesInWindow

  const [websites, openIncidents, checks] = await Promise.all([
    fetchLatestStatuses(),
    fetchOpenIncidents(),
    fetchChecks(new Date(windowStartMs), new Date(windowEndMs)),
  ])

  let upCount = 0
  let slowCount = 0
  let downCount = 0
  let pendingCount = 0

  const checksByWebsite = groupChecksByWebsiteId(checks)
  const websiteUptimeMetrics = []

  for (const site of websites) {
    if (site.latest_status === 'UP') {
      upCount += 1
    } else if (site.latest_status === 'SLOW') {
      slowCount += 1
    } else if (site.latest_status === 'DOWN') {
      downCount += 1
    } else {
      pendingCount += 1
    }

    const siteChecks = checksByWebsite.get(site.id) || []
    websiteUptimeMetrics.push(
      calculateWebsiteUptimeMetrics(siteChecks, {
        checkIntervalSeconds: site.check_interval_seconds,
        range,
        nowMs,
      })
    )
  }

  const overallUptime = aggregateOverallUptime(websiteUptimeMetrics, range)

  return {
    total_websites: websites.length,
    up_count: upCount,
    slow_count: slowCount,
    down_count: downCount,
    pending_count: pendingCount,
    open_incidents: openIncidents,
    overall_uptime_percentage: overallUptime.overall_uptime_percentage,
    reporting_period: overallUptime.reporting_period,
    available_duration_ms: overallUptime.available_duration_ms,
    unavailable_duration_ms: overallUptime.unavailable_duration_ms,
    observed_duration_ms: overallUptime.observed_duration_ms,
    unknown_duration_ms: overallUptime.unknown_duration_ms,
    has_sufficient_evidence: overallUptime.has_sufficient_evidence,
  }
}

export async function getWebsiteResponseTimeHistory(
  websiteId,
  { range, hours },
  options = {}
) {
  const nowMs = options.nowMs ?? Date.now()
  const { windowStartMs, windowEndMs } = getRangeWindow(range, nowMs)

  const findWebsite = options.findActiveWebsiteById || findActiveWebsiteById
  const fetchHistory = options.findResponseTimeHistory || findResponseTimeHistory
  const fetchWindowChecks =
    options.findChecksForSingleWebsiteInWindow ||
    findChecksForSingleWebsiteInWindow

  const website = await findWebsite(websiteId)
  if (!website) {
    throw new AppError('Website not found.', 404)
  }

  const [points, windowChecks] = await Promise.all([
    fetchHistory(websiteId, hours),
    fetchWindowChecks(
      websiteId,
      new Date(windowStartMs),
      new Date(windowEndMs)
    ),
  ])

  const uptime = calculateWebsiteUptimeMetrics(windowChecks, {
    checkIntervalSeconds: website.check_interval_seconds,
    range,
    nowMs,
  })

  return {
    website: {
      id: website.id,
      name: website.name,
      url: website.url,
    },
    range,
    hours,
    uptime,
    points,
  }
}

export async function getRecentIncidents(limit = 10, options = {}) {
  const fetchRecent = options.findRecentIncidents || findRecentIncidents
  return fetchRecent(limit)
}