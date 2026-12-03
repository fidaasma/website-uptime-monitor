import test from 'node:test'
import assert from 'node:assert/strict'
import {
  isWebsiteDue,
  runScheduledChecks,
  startMonitoringScheduler,
  stopMonitoringScheduler,
} from '../src/jobs/monitoring.job.js'

const silentLogger = { log: () => {}, error: () => {} }

test('isWebsiteDue checks intervals, null timestamps, and inactive sites', () => {
  const now = 1_700_000_060_000

  assert.equal(
    isWebsiteDue({ id: 1, check_interval_seconds: 60, last_checked_at: null }, now),
    true
  )

  assert.equal(
    isWebsiteDue(
      {
        id: 2,
        check_interval_seconds: 60,
        last_checked_at: new Date(now - 30_000),
      },
      now
    ),
    false
  )

  assert.equal(
    isWebsiteDue(
      {
        id: 3,
        check_interval_seconds: 60,
        last_checked_at: new Date(now - 60_000),
      },
      now
    ),
    true
  )

  assert.equal(
    isWebsiteDue(
      {
        id: 4,
        is_active: 0,
        check_interval_seconds: 60,
        last_checked_at: null,
      },
      now
    ),
    false
  )
})

test('prevents overlapping checks for the same website', async () => {
  const inFlightSet = new Set([1])
  const checkedIds = []

  const summary = await runScheduledChecks({
    inFlightSet,
    logger: silentLogger,
    fetchWebsites: async () => [
      { id: 1, url: 'https://a.example', check_interval_seconds: 60, last_checked_at: null },
      { id: 2, url: 'https://b.example', check_interval_seconds: 60, last_checked_at: null },
    ],
    executeCheck: async (site) => {
      checkedIds.push(site.id)
      return { status: 'UP', response_time_ms: 100 }
    },
  })

  assert.deepEqual(checkedIds, [2])
  assert.equal(summary.checked, 1)
  assert.equal(summary.skipped, 1)
})

test('enforces concurrency limit across many due websites', async () => {
  let activeCount = 0
  let maxActiveCount = 0

  const websites = Array.from({ length: 6 }, (_, i) => ({
    id: i + 1,
    url: `https://site${i + 1}.example`,
    check_interval_seconds: 60,
    last_checked_at: null,
  }))

  const summary = await runScheduledChecks({
    concurrency: 2,
    inFlightSet: new Set(),
    logger: silentLogger,
    fetchWebsites: async () => websites,
    executeCheck: async () => {
      activeCount += 1
      maxActiveCount = Math.max(maxActiveCount, activeCount)
      await new Promise((resolve) => setTimeout(resolve, 15))
      activeCount -= 1
      return { status: 'UP', response_time_ms: 15 }
    },
  })

  assert.equal(maxActiveCount, 2)
  assert.equal(summary.checked, 6)
})

test('continues checking other websites if one check throws an error', async () => {
  const completed = []

  const summary = await runScheduledChecks({
    concurrency: 2,
    inFlightSet: new Set(),
    logger: silentLogger,
    fetchWebsites: async () => [
      { id: 1, url: 'https://fail.example', check_interval_seconds: 60, last_checked_at: null },
      { id: 2, url: 'https://ok.example', check_interval_seconds: 60, last_checked_at: null },
    ],
    executeCheck: async (site) => {
      if (site.id === 1) throw new Error('Simulated failure')
      completed.push(site.id)
      return { status: 'UP', response_time_ms: 50 }
    },
  })

  assert.deepEqual(completed, [2])
  assert.equal(summary.checked, 1)
  assert.equal(summary.failed, 1)
})

test('ensures only one scheduler instance is registered', () => {
  let scheduleCalls = 0
  const fakeCron = {
    schedule: () => {
      scheduleCalls += 1
      return { stop: () => {} }
    },
  }

  const first = startMonitoringScheduler({ cronLib: fakeCron, logger: silentLogger })
  const second = startMonitoringScheduler({ cronLib: fakeCron, logger: silentLogger })

  assert.equal(scheduleCalls, 1)
  assert.equal(first, second)

  stopMonitoringScheduler()
})