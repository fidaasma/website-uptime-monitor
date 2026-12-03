import test from 'node:test'
import assert from 'node:assert/strict'
import express from 'express'
import {
  getDashboardSummary,
  getRecentIncidents,
  getWebsiteResponseTimeHistory,
} from '../src/modules/dashboard/dashboard.service.js'
import {
  validateRecentLimit,
  validateTimeRange,
} from '../src/modules/dashboard/dashboard.validation.js'
import { createDashboardRoutes } from '../src/modules/dashboard/dashboard.routes.js'
import { createErrorHandler } from '../src/middleware/errorHandler.js'
import { AppError } from '../src/utils/appError.js'

const NOW = Date.parse('2026-12-03T13:00:00.000Z')
const MIN = 60 * 1000

test('getDashboardSummary aggregates latest statuses and time-based overall uptime', async () => {
  const summary = await getDashboardSummary({
    range: '24h',
    nowMs: NOW,
    findActiveWebsitesLatestStatus: async () => [
      { id: 1, check_interval_seconds: 60, latest_status: 'UP' },
      { id: 2, check_interval_seconds: 60, latest_status: 'SLOW' },
      { id: 3, check_interval_seconds: 60, latest_status: 'DOWN' },
      { id: 4, check_interval_seconds: 60, latest_status: null },
    ],
    countOpenIncidents: async () => 1,
    findChecksForActiveWebsitesInWindow: async () => [
      { id: 1, website_id: 1, status: 'UP', checked_at: new Date(NOW - 2 * MIN) },
      { id: 2, website_id: 2, status: 'SLOW', checked_at: new Date(NOW - 2 * MIN) },
      { id: 3, website_id: 3, status: 'DOWN', checked_at: new Date(NOW - 2 * MIN) },
    ],
  })

  assert.equal(summary.total_websites, 4)
  assert.equal(summary.up_count, 1)
  assert.equal(summary.slow_count, 1)
  assert.equal(summary.down_count, 1)
  assert.equal(summary.pending_count, 1)
  assert.equal(summary.open_incidents, 1)
  assert.equal(summary.reporting_period, '24h')
  assert.equal(summary.overall_uptime_percentage, 66.67)
  assert.equal(summary.has_sufficient_evidence, true)
})

test('getDashboardSummary handles empty datasets cleanly', async () => {
  const summary = await getDashboardSummary({
    range: '24h',
    nowMs: NOW,
    findActiveWebsitesLatestStatus: async () => [],
    countOpenIncidents: async () => 0,
    findChecksForActiveWebsitesInWindow: async () => [],
  })

  assert.equal(summary.total_websites, 0)
  assert.equal(summary.overall_uptime_percentage, null)
  assert.equal(summary.has_sufficient_evidence, false)
})

test('getWebsiteResponseTimeHistory returns points, uptime, and throws 404 when missing', async () => {
  await assert.rejects(
    () =>
      getWebsiteResponseTimeHistory(
        999,
        { range: '24h', hours: 24 },
        { findActiveWebsiteById: async () => null }
      ),
    (err) => err instanceof AppError && err.statusCode === 404
  )

  const result = await getWebsiteResponseTimeHistory(
    2,
    { range: '6h', hours: 6 },
    {
      nowMs: NOW,
      findActiveWebsiteById: async () => ({
        id: 2,
        name: 'Google',
        url: 'https://www.google.com',
        check_interval_seconds: 60,
      }),
      findResponseTimeHistory: async () => [
        {
          id: 1,
          status: 'UP',
          status_code: 200,
          response_time_ms: 180,
          checked_at: new Date(NOW - 1 * MIN).toISOString(),
        },
      ],
      findChecksForSingleWebsiteInWindow: async () => [
        { id: 1, website_id: 2, status: 'UP', checked_at: new Date(NOW - 2 * MIN) },
      ],
    }
  )

  assert.equal(result.website.name, 'Google')
  assert.equal(result.range, '6h')
  assert.equal(result.points.length, 1)
  assert.equal(result.uptime.uptime_percentage, 100)
})

test('getRecentIncidents returns incidents and handles empty list', async () => {
  const empty = await getRecentIncidents(10, {
    findRecentIncidents: async () => [],
  })
  assert.deepEqual(empty, [])
})

test('dashboard validation rejects invalid range and limit', () => {
  assert.throws(
    () => validateTimeRange('99d'),
    (err) => err instanceof AppError && err.statusCode === 400
  )
  assert.throws(
    () => validateRecentLimit('100'),
    (err) => err instanceof AppError && err.statusCode === 400
  )
})

test('GET /api/dashboard/incidents/recent handles valid, omitted, and invalid limits', async () => {
  let receivedLimit = null

  const testApp = express()
  testApp.use(
    '/api/dashboard',
    createDashboardRoutes({
      getRecentIncidents: async (limit) => {
        receivedLimit = limit
        return [{ id: 1, website_name: 'Test Site', status: 'OPEN' }]
      },
    })
  )
  testApp.use(
    createErrorHandler({
      nodeEnv: 'production',
      logger: { error: () => {} },
    })
  )

  const server = await new Promise((resolve) => {
    const s = testApp.listen(0, '127.0.0.1', () => resolve(s))
  })
  const { port } = server.address()
  const baseUrl = `http://127.0.0.1:${port}/api/dashboard/incidents/recent`

  try {
    const res5 = await fetch(`${baseUrl}?limit=5`)
    assert.equal(res5.status, 200)
    const body5 = await res5.json()
    assert.equal(body5.status, 'ok')
    assert.equal(receivedLimit, 5)

    const resDefault = await fetch(baseUrl)
    assert.equal(resDefault.status, 200)
    assert.equal(receivedLimit, 10)

    const invalidQueries = [
      '?limit=',
      '?limit=0',
      '?limit=-3',
      '?limit=2.5',
      '?limit=abc',
      '?limit=100',
    ]
    for (const query of invalidQueries) {
      const badRes = await fetch(`${baseUrl}${query}`)
      assert.equal(badRes.status, 400, `Expected 400 for ${query}`)
    }
  } finally {
    await new Promise((resolve) => server.close(resolve))
  }
})