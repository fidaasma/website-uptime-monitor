import test from 'node:test'
import assert from 'node:assert/strict'
import { checkWebsite } from '../src/modules/monitoring/monitoring.service.js'
import { AppError } from '../src/utils/appError.js'

const publicLookup = async () => [{ address: '93.184.216.34', family: 4 }]

test('persists successful UP check and returns saved record', async () => {
  let savedPayload = null

  const savedRecord = await checkWebsite(
    { id: 1, url: 'https://example.com' },
    {
      lookup: publicLookup,
      requestFn: async () => ({ status: 200, headers: {} }),
      saveCheck: async (payload) => {
        savedPayload = payload
        return { id: 101, ...payload }
      },
    }
  )

  assert.equal(savedRecord.id, 101)
  assert.equal(savedPayload.website_id, 1)
  assert.equal(savedPayload.status, 'UP')
  assert.equal(savedPayload.status_code, 200)
  assert.equal(typeof savedPayload.response_time_ms, 'number')
  assert.equal(savedPayload.error_type, null)
  assert.equal(savedPayload.error_message, null)
  assert.ok(savedPayload.checked_at instanceof Date)
})

test('persists failed checks for HTTP 5xx, timeout, and DNS failure', async () => {
  // 1. HTTP 500
  let saved500 = null
  const res500 = await checkWebsite(
    { id: 2, url: 'https://example.com' },
    {
      lookup: publicLookup,
      requestFn: async () => ({ status: 503, headers: {} }),
      saveCheck: async (payload) => {
        saved500 = payload
        return { id: 102, ...payload }
      },
    }
  )
  assert.equal(res500.id, 102)
  assert.equal(saved500.status, 'DOWN')
  assert.equal(saved500.status_code, 503)
  assert.equal(saved500.error_type, 'HTTP_5XX')

  // 2. Timeout
  let savedTimeout = null
  await checkWebsite(
    { id: 3, url: 'https://example.com' },
    {
      lookup: publicLookup,
      requestFn: async () => {
        const err = new Error('Timed out')
        err.name = 'AbortError'
        throw err
      },
      saveCheck: async (payload) => {
        savedTimeout = payload
        return { id: 103, ...payload }
      },
    }
  )
  assert.equal(savedTimeout.status, 'DOWN')
  assert.equal(savedTimeout.status_code, null)
  assert.equal(savedTimeout.error_type, 'TIMEOUT')

  // 3. DNS error
  let savedDns = null
  await checkWebsite(
    { id: 4, url: 'https://nonexistent.example' },
    {
      lookup: async () => {
        const err = new Error('ENOTFOUND')
        err.code = 'ENOTFOUND'
        throw err
      },
      saveCheck: async (payload) => {
        savedDns = payload
        return { id: 104, ...payload }
      },
    }
  )
  assert.equal(savedDns.status, 'DOWN')
  assert.equal(savedDns.error_type, 'DNS_ERROR')
})

test('does not persist when website does not exist or is inactive', async () => {
  let saveCalled = false

  await assert.rejects(
    () =>
      checkWebsite(999, {
        findWebsiteById: async () => null,
        saveCheck: async () => {
          saveCalled = true
        },
      }),
    (err) => err instanceof AppError && err.statusCode === 404
  )

  assert.equal(saveCalled, false)
})

test('propagates database errors when saving check fails', async () => {
  await assert.rejects(
    () =>
      checkWebsite(
        { id: 1, url: 'https://example.com' },
        {
          lookup: publicLookup,
          requestFn: async () => ({ status: 200, headers: {} }),
          saveCheck: async () => {
            throw new Error('ER_ACCESS_DENIED_ERROR')
          },
        }
      ),
    (err) => err.message === 'ER_ACCESS_DENIED_ERROR'
  )
})