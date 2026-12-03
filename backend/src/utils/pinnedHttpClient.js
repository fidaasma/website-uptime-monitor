import http from 'node:http'
import https from 'node:https'

export function pinnedHttpRequest({
  parsedUrl,
  pinnedIp,
  family,
  timeoutMs = 5000,
  headers = {},
}) {
  const client = parsedUrl.protocol === 'https:' ? https : http

  return new Promise((resolve, reject) => {
    const req = client.request(
      parsedUrl,
      {
        method: 'GET',
        headers,
        // Pin socket connection to the exact validated IP (prevents DNS rebinding)
        lookup: (_hostname, options, callback) => {
          if (options && options.all) {
            return callback(null, [{ address: pinnedIp, family }])
          }
          return callback(null, pinnedIp, family)
        },
      },
      (res) => {
        // Drain body without buffering so the socket closes cleanly
        res.resume()
        res.on('end', () => {
          resolve({
            status: res.statusCode || 0,
            headers: res.headers,
          })
        })
      }
    )

    req.setTimeout(timeoutMs, () => {
      const timeoutError = new Error('Request timed out')
      timeoutError.name = 'AbortError'
      req.destroy(timeoutError)
    })

    req.on('error', (err) => {
      reject(err)
    })

    req.end()
  })
}