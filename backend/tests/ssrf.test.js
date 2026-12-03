import test from 'node:test'
import assert from 'node:assert/strict'
import http from 'node:http'
import { validateSafeHttpUrl } from '../src/utils/ssrfGuard.js'
import { createWebsite } from '../src/modules/websites/websites.service.js'
import { checkWebsite } from '../src/modules/monitoring/monitoring.service.js'
import { AppError } from '../src/utils/appError.js'

test('blocks localhost and .localhost hostnames', async () => {
  await assert.rejects(
    () => validateSafeHttpUrl('http://localhost:5000/api/health'),
    (err) => err instanceof AppError && err.statusCode === 400
  )
  await assert.rejects(
    () => validateSafeHttpUrl('http://sub.localhost/'),
    (err) => err instanceof AppError && err.statusCode === 400
  )
})

test('blocks private IPv4 ranges', async () => {
  const privateUrls = [
    'http://127.0.0.1/',
    'http://10.0.0.1/',
    'http://172.16.0.5/',
    'http://192.168.1.1/',
  ]

  for (const url of privateUrls) {
    await assert.rejects(
      () => validateSafeHttpUrl(url),
      (err) => err instanceof AppError && err.statusCode === 400
    )
  }
})

test('blocks IPv6 loopback and IPv4-mapped IPv6 addresses', async () => {
  const ipv6Urls = [
    'http://[::1]/',
    'http://[0:0:0:0:0:0:0:1]/',
    'http://[::ffff:127.0.0.1]/',
    'http://[::ffff:169.254.169.254]/',
  ]

  for (const url of ipv6Urls) {
    await assert.rejects(
      () => validateSafeHttpUrl(url),
      (err) => err instanceof AppError && err.statusCode === 400
    )
  }
})

test('blocks cloud metadata IP at validation and registration', async () => {
  await assert.rejects(
    () => validateSafeHttpUrl('http://169.254.169.254/latest/meta-data/'),
    (err) => err instanceof AppError && err.statusCode === 400
  )

  await assert.rejects(
    () =>
      createWebsite({
        name: 'Metadata Probe',
        url: 'http://169.254.169.254',
        check_interval_seconds: 60,
      }),
    (err) => err instanceof AppError && err.statusCode === 400
  )
})

test('blocks public domain resolving to a private IP', async () => {
  const fakeLookup = async () => [{ address: '10.0.0.15', family: 4 }]

  await assert.rejects(
    () => validateSafeHttpUrl('https://rebind.example.com', { lookup: fakeLookup }),
    (err) => err instanceof AppError && err.statusCode === 400
  )
})

test('blocks redirects pointing to private or metadata IPs', async () => {
  const server = http.createServer((req, res) => {
    res.writeHead(302, { Location: 'http://169.254.169.254/latest/meta-data/' })
    res.end()
  })

  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
  const { port } = server.address()

  try {
    // Simulate a public domain whose pinned IP routes to our local test server,
    // while any redirect to 169.254.169.254 must still be blocked by ssrfGuard.
    let lookupCalls = 0
    const mockLookup = async (hostname) => {
      lookupCalls += 1
      if (hostname === 'public-redirect.example') {
        return [{ address: '93.184.216.34', family: 4 }]
      }
      throw new Error('Unexpected DNS lookup')
    }

    const mockRequestFn = async ({ parsedUrl, pinnedIp }) => {
      assert.equal(pinnedIp, '93.184.216.34')
      // Forward the test request to our local redirect server
      return new Promise((resolve, reject) => {
        const req = http.get(`http://127.0.0.1:${port}${parsedUrl.pathname}`, (res) => {
          res.resume()
          resolve({ status: res.statusCode, headers: res.headers })
        })
        req.on('error', reject)
      })
    }

    await assert.rejects(
      () =>
        checkWebsite(
          { id: 1, url: 'http://public-redirect.example/start' },
          { lookup: mockLookup, requestFn: mockRequestFn }
        ),
      (err) => err instanceof AppError && err.statusCode === 400
    )
    assert.equal(lookupCalls, 1)
  } finally {
    server.close()
  }
})