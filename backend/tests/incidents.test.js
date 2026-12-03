import test from 'node:test'
import assert from 'node:assert/strict'
import {
  evaluateIncidentForCheck,
  getIncidentWithChecks,
} from '../src/modules/incidents/incidents.service.js'
import { AppError } from '../src/utils/appError.js'

// In-memory simulator of the transactional repository behavior
function createInMemoryIncidentStore() {
  const checks = []
  const incidents = []
  let nextIncidentId = 1

  return {
    checks,
    incidents,
    async evaluateTx({ websiteId, checkStatus, checkedAt, failureThreshold }) {
      checks.push({
        id: checks.length + 1,
        website_id: websiteId,
        status: checkStatus,
        checked_at: checkedAt,
      })

      const openIncident = incidents.find(
        (inc) => inc.website_id === websiteId && inc.status === 'OPEN'
      )

      if (checkStatus === 'DOWN') {
        if (openIncident) {
          return { action: 'already_open', incident: openIncident }
        }

        const recent = checks
          .filter((c) => c.website_id === websiteId)
          .slice(-failureThreshold)

        if (
          recent.length >= failureThreshold &&
          recent.every((c) => c.status === 'DOWN')
        ) {
          const created = {
            id: nextIncidentId++,
            website_id: websiteId,
            started_at: recent[0].checked_at,
            resolved_at: null,
            status: 'OPEN',
          }
          incidents.push(created)
          return { action: 'opened', incident: created }
        }

        return { action: 'below_threshold', incident: null }
      }

      if (openIncident) {
        openIncident.status = 'RESOLVED'
        openIncident.resolved_at = checkedAt
        return { action: 'resolved', incident: openIncident }
      }

      return { action: 'no_change', incident: null }
    },
  }
}

test('does not create an incident on a single transient DOWN check', async () => {
  const store = createInMemoryIncidentStore()

  const res = await evaluateIncidentForCheck(
    { website_id: 1, status: 'DOWN', checked_at: new Date('2026-12-03T10:00:00Z') },
    { failureThreshold: 2, evaluateTx: store.evaluateTx }
  )

  assert.equal(res.action, 'below_threshold')
  assert.equal(store.incidents.length, 0)
})

test('creates one OPEN incident after 2 consecutive DOWN checks and avoids duplicates', async () => {
  const store = createInMemoryIncidentStore()

  await evaluateIncidentForCheck(
    { website_id: 1, status: 'DOWN', checked_at: new Date('2026-12-03T10:00:00Z') },
    { failureThreshold: 2, evaluateTx: store.evaluateTx }
  )

  const second = await evaluateIncidentForCheck(
    { website_id: 1, status: 'DOWN', checked_at: new Date('2026-12-03T10:01:00Z') },
    { failureThreshold: 2, evaluateTx: store.evaluateTx }
  )

  assert.equal(second.action, 'opened')
  assert.equal(store.incidents.length, 1)
  assert.equal(store.incidents[0].status, 'OPEN')

  // Third consecutive DOWN check should not create a duplicate incident
  const third = await evaluateIncidentForCheck(
    { website_id: 1, status: 'DOWN', checked_at: new Date('2026-12-03T10:02:00Z') },
    { failureThreshold: 2, evaluateTx: store.evaluateTx }
  )

  assert.equal(third.action, 'already_open')
  assert.equal(store.incidents.length, 1)
})

test('resolves open incident on recovery and handles repeated outages', async () => {
  const store = createInMemoryIncidentStore()
  const opts = { failureThreshold: 2, evaluateTx: store.evaluateTx }

  // Outage #1
  await evaluateIncidentForCheck({ website_id: 1, status: 'DOWN', checked_at: new Date('2026-12-03T10:00:00Z') }, opts)
  await evaluateIncidentForCheck({ website_id: 1, status: 'DOWN', checked_at: new Date('2026-12-03T10:01:00Z') }, opts)
  assert.equal(store.incidents.length, 1)

  // Recovery
  const recoveryTime = new Date('2026-12-03T10:02:00Z')
  const resolved = await evaluateIncidentForCheck(
    { website_id: 1, status: 'UP', checked_at: recoveryTime },
    opts
  )
  assert.equal(resolved.action, 'resolved')
  assert.equal(store.incidents[0].status, 'RESOLVED')
  assert.equal(store.incidents[0].resolved_at, recoveryTime)

  // Single DOWN after recovery should NOT open an incident
  await evaluateIncidentForCheck({ website_id: 1, status: 'DOWN', checked_at: new Date('2026-12-03T10:03:00Z') }, opts)
  assert.equal(store.incidents.length, 1)

  // Second consecutive DOWN opens Outage #2
  await evaluateIncidentForCheck({ website_id: 1, status: 'DOWN', checked_at: new Date('2026-12-03T10:04:00Z') }, opts)
  assert.equal(store.incidents.length, 2)
  assert.equal(store.incidents[1].status, 'OPEN')
})

test('getIncidentWithChecks returns 404 when missing and includes checks when found', async () => {
  await assert.rejects(
    () =>
      getIncidentWithChecks(999, {
        findIncidentById: async () => null,
      }),
    (err) => err instanceof AppError && err.statusCode === 404
  )

  const detail = await getIncidentWithChecks(1, {
    findIncidentById: async () => ({
      id: 1,
      website_id: 4,
      website_name: 'HTTP 500',
      website_url: 'https://httpbin.org/status/500',
      started_at: '2026-12-03T10:00:00.000Z',
      resolved_at: null,
      status: 'OPEN',
    }),
    findChecksForIncident: async () => [
      { id: 10, status: 'DOWN', status_code: 500 },
    ],
  })

  assert.equal(detail.id, 1)
  assert.equal(detail.monitoring_checks.length, 1)
})