import cron from 'node-cron'
import { env } from '../config/env.js'
import { findActiveWebsitesWithLastCheck } from '../modules/monitoring/monitoring.repository.js'
import { checkWebsite } from '../modules/monitoring/monitoring.service.js'

let scheduledTask = null
const inFlightWebsiteIds = new Set()

export function isWebsiteDue(website, nowMs = Date.now()) {
  if (website.is_active === 0 || website.is_active === false) {
    return false
  }

  if (!website.last_checked_at) {
    return true
  }

  const lastCheckedMs = new Date(website.last_checked_at).getTime()
  if (Number.isNaN(lastCheckedMs)) {
    return true
  }

  const intervalMs = Number(website.check_interval_seconds) * 1000
  return nowMs - lastCheckedMs >= intervalMs
}

export async function runWithConcurrencyLimit(items, concurrency, workerFn) {
  const limit = Math.max(1, concurrency)
  let nextIndex = 0

  async function worker() {
    while (nextIndex < items.length) {
      const currentIndex = nextIndex
      nextIndex += 1
      await workerFn(items[currentIndex])
    }
  }

  const workerCount = Math.min(limit, items.length)
  await Promise.all(Array.from({ length: workerCount }, () => worker()))
}

export async function runScheduledChecks(options = {}) {
  const fetchWebsites = options.fetchWebsites || findActiveWebsitesWithLastCheck
  const executeCheck = options.executeCheck || checkWebsite
  const concurrency = options.concurrency || env.monitor.concurrency
  const nowMs = options.nowMs ?? Date.now()
  const inFlightSet = options.inFlightSet || inFlightWebsiteIds
  const logger = options.logger || console

  let websites
  try {
    websites = await fetchWebsites()
  } catch (error) {
    logger.error('[Scheduler] Failed to load active websites:', error.message)
    return { checked: 0, skipped: 0, failed: 0 }
  }

  const dueWebsites = websites.filter((website) => {
    if (!isWebsiteDue(website, nowMs)) return false
    if (inFlightSet.has(website.id)) {
      logger.log(
        `[Scheduler] Skipping website #${website.id} (previous check still in progress)`
      )
      return false
    }
    return true
  })

  if (dueWebsites.length === 0) {
    return { checked: 0, skipped: websites.length, failed: 0 }
  }

  let checked = 0
  let failed = 0

  await runWithConcurrencyLimit(dueWebsites, concurrency, async (website) => {
    inFlightSet.add(website.id)
    logger.log(
      `[Scheduler] Starting check for website #${website.id} (${website.url})`
    )

    try {
      const result = await executeCheck(website)
      checked += 1
      logger.log(
        `[Scheduler] Completed check for website #${website.id}: ${result.status} (${result.response_time_ms ?? 'N/A'} ms)`
      )
    } catch (error) {
      failed += 1
      logger.error(
        `[Scheduler] Check failed for website #${website.id}: ${error.message}`
      )
    } finally {
      inFlightSet.delete(website.id)
    }
  })

  return {
    checked,
    skipped: websites.length - dueWebsites.length,
    failed,
  }
}

export function startMonitoringScheduler(options = {}) {
  const cronLib = options.cronLib || cron
  const schedule = options.schedule || env.monitor.cronSchedule
  const logger = options.logger || console

  if (scheduledTask) {
    logger.log('[Scheduler] Monitoring scheduler is already running.')
    return scheduledTask
  }

  scheduledTask = cronLib.schedule(schedule, () => {
    runScheduledChecks(options)
  })

  logger.log(
    `[Scheduler] Monitoring scheduler started (cron: "${schedule}", concurrency: ${options.concurrency || env.monitor.concurrency})`
  )

  return scheduledTask
}

export function stopMonitoringScheduler() {
  if (scheduledTask) {
    scheduledTask.stop()
    scheduledTask = null
    inFlightWebsiteIds.clear()
    console.log('[Scheduler] Monitoring scheduler stopped.')
  }
}