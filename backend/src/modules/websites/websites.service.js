import { AppError } from '../../utils/appError.js'
import { validateSafeHttpUrl } from '../../utils/ssrfGuard.js'
import {
  calculateWebsiteUptimeMetrics,
  getRangeWindow,
} from '../../utils/uptimeCalculator.js'
import {
  deactivateWebsiteById,
  findActiveWebsiteById,
  findAllActiveWebsites,
  findChecksForActiveWebsitesInWindow,
  findWebsiteByUrl,
  insertWebsite,
  reactivateWebsiteById,
} from './websites.repository.js'

export function groupChecksByWebsiteId(checks = []) {
  const grouped = new Map()
  for (const check of checks) {
    if (!grouped.has(check.website_id)) {
      grouped.set(check.website_id, [])
    }
    grouped.get(check.website_id).push(check)
  }
  return grouped
}

export function formatWebsiteWithStatus(row, uptimeMetrics) {
  return {
    id: row.id,
    name: row.name,
    url: row.url,
    check_interval_seconds: row.check_interval_seconds,
    created_at: row.created_at,
    updated_at: row.updated_at,
    status: row.latest_status || 'PENDING',
    response_time_ms:
      row.latest_response_time_ms !== null &&
      row.latest_response_time_ms !== undefined
        ? Number(row.latest_response_time_ms)
        : null,
    uptime_percentage: uptimeMetrics.uptime_percentage,
    reporting_period: uptimeMetrics.reporting_period,
    available_duration_ms: uptimeMetrics.available_duration_ms,
    unavailable_duration_ms: uptimeMetrics.unavailable_duration_ms,
    unknown_duration_ms: uptimeMetrics.unknown_duration_ms,
    observed_duration_ms: uptimeMetrics.observed_duration_ms,
    has_sufficient_evidence: uptimeMetrics.has_sufficient_evidence,
    last_checked: row.latest_checked_at || null,
  }
}

export async function createWebsite(websiteData, options = {}) {
  try {
    await validateSafeHttpUrl(websiteData.url, options)
  } catch (error) {
    if (error instanceof AppError) {
      throw error
    }
    throw new AppError('Unable to verify target website URL.', 400)
  }

  const findByUrl = options.findWebsiteByUrl || findWebsiteByUrl
  const reactivateFn = options.reactivateWebsiteById || reactivateWebsiteById
  const insertFn = options.insertWebsite || insertWebsite

  const existing = await findByUrl(websiteData.url)
  if (existing) {
    if (existing.is_active === 1 || existing.is_active === true) {
      throw new AppError('A website with this URL already exists.', 409)
    }

    return reactivateFn(existing.id, {
      name: websiteData.name,
      check_interval_seconds: websiteData.check_interval_seconds,
    })
  }

  try {
    return await insertFn(websiteData)
  } catch (error) {
    if (error.code === 'ER_DUP_ENTRY') {
      throw new AppError('A website with this URL already exists.', 409)
    }
    throw error
  }
}

export async function listActiveWebsites(options = {}) {
  const range = options.range || '24h'
  const nowMs = options.nowMs ?? Date.now()
  const { windowStartMs, windowEndMs } = getRangeWindow(range, nowMs)

  const fetchWebsites = options.findAllActiveWebsites || findAllActiveWebsites
  const fetchChecks =
    options.findChecksForActiveWebsitesInWindow ||
    findChecksForActiveWebsitesInWindow

  const [rows, checks] = await Promise.all([
    fetchWebsites(),
    fetchChecks(new Date(windowStartMs), new Date(windowEndMs)),
  ])

  const checksByWebsite = groupChecksByWebsiteId(checks)

  return rows.map((row) => {
    const siteChecks = checksByWebsite.get(row.id) || []
    const metrics = calculateWebsiteUptimeMetrics(siteChecks, {
      checkIntervalSeconds: row.check_interval_seconds,
      range,
      nowMs,
    })
    return formatWebsiteWithStatus(row, metrics)
  })
}

export async function getActiveWebsiteById(id, options = {}) {
  const findById = options.findActiveWebsiteById || findActiveWebsiteById
  const website = await findById(id)

  if (!website) {
    throw new AppError('Website not found.', 404)
  }

  return website
}

export async function removeWebsiteById(id, options = {}) {
  const deactivateFn = options.deactivateWebsiteById || deactivateWebsiteById
  const deactivated = await deactivateFn(id)

  if (!deactivated) {
    throw new AppError('Website not found.', 404)
  }
}