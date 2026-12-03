import test from 'node:test'
import assert from 'node:assert/strict'
import {
  diagnoseIncident,
  getIncidentDiagnoses,
  validateAiDiagnosisOutput,
} from '../src/modules/diagnoses/diagnoses.service.js'
import { AppError } from '../src/utils/appError.js'

const sampleIncident = {
  id: 1,
  website_id: 6,
  website_name: 'DNS Failure Test',
  website_url: '[https://this-domain-definitely-does-not-exist.invalid](https://this-domain-definitely-does-not-exist.invalid)',
  started_at: '2026-12-03T13:24:10.285Z',
  resolved_at: null,
  status: 'OPEN',
  monitoring_checks: [
    {
      id: 6,
      status: 'DOWN',
      status_code: null,
      response_time_ms: null,
      error_type: 'DNS_ERROR',
      error_message: 'Failed to resolve website hostname.',
      checked_at: '2026-12-03T13:32:00.148Z',
    },
  ],
}

test('diagnoseIncident uses Groq model, validates, and saves diagnosis', async () => {
  let savedPayload = null
  let usedModel = null

  const result = await diagnoseIncident(1, {
    apiKey: 'test-groq-key',
    model: 'openai/gpt-oss-20b',
    getIncidentWithChecks: async () => sampleIncident,
    generateFn: async ({ model }) => {
      usedModel = model
      return JSON.stringify({
        explanation: 'The monitor could not find the IP address for this domain.',
        probable_cause: 'Missing or misconfigured DNS records.',
        suggested_actions: [
          'Verify the domain spelling and DNS A/AAAA records.',
          'Check if the domain registration has expired.',
        ],
      })
    },
    insertDiagnosis: async (payload) => {
      savedPayload = payload
      return { id: 10, ...payload, created_at: '2026-12-03T14:00:00.000Z' }
    },
  })

  assert.equal(usedModel, 'openai/gpt-oss-20b')
  assert.equal(result.id, 10)
  assert.equal(savedPayload.incident_id, 1)
  assert.equal(savedPayload.check_id, 6)
  assert.equal(savedPayload.suggested_actions.length, 2)
})

test('diagnoseIncident throws 404 for nonexistent incident without calling Groq', async () => {
  let groqCalled = false

  await assert.rejects(
    () =>
      diagnoseIncident(999, {
        apiKey: 'test-groq-key',
        getIncidentWithChecks: async () => {
          throw new AppError('Incident not found.', 404)
        },
        generateFn: async () => {
          groqCalled = true
          return '{}'
        },
      }),
    (err) => err instanceof AppError && err.statusCode === 404
  )

  assert.equal(groqCalled, false)
})

test('diagnoseIncident handles missing key, invalid key, timeout, and rate limit', async () => {
  await assert.rejects(
    () => diagnoseIncident(1, { apiKey: '' }),
    (err) => err instanceof AppError && err.statusCode === 503
  )

  await assert.rejects(
    () =>
      diagnoseIncident(1, {
        apiKey: 'bad-key',
        getIncidentWithChecks: async () => sampleIncident,
        generateFn: async () => {
          const err = new Error('Invalid API Key')
          err.status = 401
          throw err
        },
      }),
    (err) => err instanceof AppError && err.statusCode === 502
  )

  await assert.rejects(
    () =>
      diagnoseIncident(1, {
        apiKey: 'test-groq-key',
        getIncidentWithChecks: async () => sampleIncident,
        generateFn: async () => {
          const err = new Error('Timed out')
          err.name = 'APIConnectionTimeoutError'
          throw err
        },
      }),
    (err) => err instanceof AppError && err.statusCode === 504
  )

  await assert.rejects(
    () =>
      diagnoseIncident(1, {
        apiKey: 'test-groq-key',
        getIncidentWithChecks: async () => sampleIncident,
        generateFn: async () => {
          const err = new Error('Rate limit reached')
          err.status = 429
          throw err
        },
      }),
    (err) => err instanceof AppError && err.statusCode === 429
  )
})

test('validateAiDiagnosisOutput rejects malformed JSON and missing fields', () => {
  assert.throws(
    () => validateAiDiagnosisOutput('not json'),
    (err) => err instanceof AppError && err.statusCode === 502
  )

  assert.throws(
    () =>
      validateAiDiagnosisOutput(
        JSON.stringify({
          explanation: 'Something failed',
          probable_cause: 'Unknown',
          suggested_actions: [],
        })
      ),
    (err) => err instanceof AppError && err.statusCode === 502
  )
})

test('diagnoseIncident prevents concurrent duplicate requests for same incident', async () => {
  const inFlightSet = new Set([1])

  await assert.rejects(
    () => diagnoseIncident(1, { apiKey: 'test-groq-key', inFlightSet }),
    (err) => err instanceof AppError && err.statusCode === 409
  )
})

test('getIncidentDiagnoses returns history and throws 404 when incident is missing', async () => {
  await assert.rejects(
    () =>
      getIncidentDiagnoses(999, {
        findIncidentById: async () => null,
      }),
    (err) => err instanceof AppError && err.statusCode === 404
  )

  const list = await getIncidentDiagnoses(1, {
    findIncidentById: async () => ({ id: 1 }),
    findDiagnosesByIncidentId: async () => [{ id: 10, incident_id: 1 }],
  })
  assert.equal(list.length, 1)
})