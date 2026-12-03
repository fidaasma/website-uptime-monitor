import test from 'node:test'
import assert from 'node:assert/strict'
import {
  createWebsite,
  getActiveWebsiteById,
  listActiveWebsites,
  removeWebsiteById,
} from '../src/modules/websites/websites.service.js'
import { AppError } from '../src/utils/appError.js'

const NOW = Date.parse('2026-12-03T13:05:00.000Z')
const MIN = 60 * 1000

test('listActiveWebsites computes time-based uptime for UP, SLOW, DOWN, and PENDING', async () => {
  const mockRows = [
    {
      id: 1,
      name: 'Google',
      url: 'https://www.google.com',
      check_interval_seconds: 60,
      created_at: '2026-12-03T10:00:00.000Z',
      updated_at: '2026-12-03T10:00:00.000Z',
      latest_status: 'UP',
      latest_response_time_ms: 142,
      latest_checked_at: new Date(NOW - 1 * MIN).toISOString(),
    },
    {
      id: 2,
      name: 'Slow API',
      url: 'https://slow.example.com',
      check_interval_seconds: 60,
      created_at: '2026-12-03T10:00:00.000Z',
      updated_at: '2026-12-03T10:00:00.000Z',
      latest_status: 'SLOW',
      latest_response_time_ms: 1450,
      latest_checked_at: new Date(NOW - 1 * MIN).toISOString(),
    },
    {
      id: 3,
      name: 'Timeout Site',
      url: 'https://down.example.com',
      check_interval_seconds: 60,
      created_at: '2026-12-03T10:00:00.000Z',
      updated_at: '2026-12-03T10:00:00.000Z',
      latest_status: 'DOWN',
      latest_response_time_ms: null,
      latest_checked_at: new Date(NOW - 1 * MIN).toISOString(),
    },
    {
      id: 4,
      name: 'New Site',
      url: 'https://new.example.com',
      check_interval_seconds: 60,
      created_at: '2026-12-03T13:03:00.000Z',
      updated_at: '2026-12-03T13:03:00.000Z',
      latest_status: null,
      latest_response_time_ms: null,
      latest_checked_at: null,
    },
  ]

  const mockChecks = [
    { id: 1, website_id: 1, status: 'UP', checked_at: new Date(NOW - 2 * MIN) },
    { id: 2, website_id: 1, status: 'UP', checked_at: new Date(NOW - 1 * MIN) },
    { id: 3, website_id: 2, status: 'UP', checked_at: new Date(NOW - 2 * MIN) },
    { id: 4, website_id: 2, status: 'SLOW', checked_at: new Date(NOW - 1 * MIN) },
    { id: 5, website_id: 3, status: 'UP', checked_at: new Date(NOW - 2 * MIN) },
    { id: 6, website_id: 3, status: 'DOWN', checked_at: new Date(NOW - 1 * MIN) },
  ]

  const result = await listActiveWebsites({
    range: '24h',
    nowMs: NOW,
    findAllActiveWebsites: async () => mockRows,
    findChecksForActiveWebsitesInWindow: async () => mockChecks,
  })

  assert.equal(result.length, 4)
  assert.equal(result[0].status, 'UP')
  assert.equal(result[0].uptime_percentage, 100)
  assert.equal(result[0].reporting_period, '24h')

  assert.equal(result[1].status, 'SLOW')
  assert.equal(result[1].uptime_percentage, 100)

  assert.equal(result[2].status, 'DOWN')
  assert.equal(result[2].uptime_percentage, 50)

  assert.equal(result[3].status, 'PENDING')
  assert.equal(result[3].uptime_percentage, null)
  assert.equal(result[3].has_sufficient_evidence, false)
  assert.equal(result[3].last_checked, null)
})

test('existing website management, duplicate rejection, and reactivation work', async () => {
  const created = await createWebsite(
    { name: 'Example', url: 'https://example.com', check_interval_seconds: 60 },
    {
      lookup: async () => [{ address: '93.184.216.34', family: 4 }],
      findWebsiteByUrl: async () => null,
      insertWebsite: async (data) => ({ id: 10, ...data }),
    }
  )
  assert.equal(created.id, 10)

  await assert.rejects(
    () =>
      createWebsite(
        { name: 'Example', url: 'https://example.com', check_interval_seconds: 60 },
        {
          lookup: async () => [{ address: '93.184.216.34', family: 4 }],
          findWebsiteByUrl: async () => ({
            id: 5,
            url: 'https://example.com',
            is_active: 1,
          }),
        }
      ),
    (err) => err instanceof AppError && err.statusCode === 409
  )

  const reactivated = await createWebsite(
    { name: 'Example Updated', url: 'https://example.com', check_interval_seconds: 120 },
    {
      lookup: async () => [{ address: '93.184.216.34', family: 4 }],
      findWebsiteByUrl: async () => ({
        id: 5,
        url: 'https://example.com',
        is_active: 0,
      }),
      reactivateWebsiteById: async (id, updates) => ({ id, ...updates }),
    }
  )
  assert.equal(reactivated.id, 5)
  assert.equal(reactivated.name, 'Example Updated')

  await assert.rejects(
    () => getActiveWebsiteById(999, { findActiveWebsiteById: async () => null }),
    (err) => err instanceof AppError && err.statusCode === 404
  )

  await assert.rejects(
    () => removeWebsiteById(999, { deactivateWebsiteById: async () => false }),
    (err) => err instanceof AppError && err.statusCode === 404
  )
})