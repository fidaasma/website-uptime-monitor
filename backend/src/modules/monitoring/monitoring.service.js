import { AppError } from '../../utils/appError.js'
import { pinnedHttpRequest } from '../../utils/pinnedHttpClient.js'
import { validateSafeHttpUrl } from '../../utils/ssrfGuard.js'
import { findActiveWebsiteById } from '../websites/websites.repository.js'
import { insertMonitoringCheck } from './monitoring.repository.js'
import { evaluateIncidentForCheck } from '../incidents/incidents.service.js'

const CHECK_TIMEOUT_MS = 5000
const SLOW_THRESHOLD_MS = 1000
const MAX_REDIRECTS = 5
const REDIRECT_STATUS_CODES = new Set([301, 302, 303, 307, 308])

function buildCheckPayload({
  websiteId,
  status,
  statusCode = null,
  responseTimeMs = null,
  errorType = null,
  errorMessage = null,
}) {
  return {
    website_id: websiteId,
    status,
    status_code: statusCode,
    response_time_ms: responseTimeMs,
    error_type: errorType,
    error_message: errorMessage,
    checked_at: new Date(),
  }
}

export async function checkWebsite(websiteOrId, options = {}) {
  const lookup = options.lookup
  const requestFn = options.requestFn || pinnedHttpRequest
  const findWebsite = options.findWebsiteById || findActiveWebsiteById
  const saveCheck = options.saveCheck || insertMonitoringCheck

  let website = websiteOrId

  if (typeof websiteOrId === 'number' || typeof websiteOrId === 'string') {
    website = await findWebsite(websiteOrId)
  } else if (websiteOrId && !websiteOrId.url && websiteOrId.id) {
    website = await findWebsite(websiteOrId.id)
  }

  if (!website) {
    throw new AppError('Website not found.', 404)
  }

  const startTime = performance.now()
  let checkPayload

  try {
    let currentUrl = website.url
    let response = null

    for (let redirectCount = 0; redirectCount <= MAX_REDIRECTS; redirectCount += 1) {
      const { parsedUrl, pinnedIp, family } = await validateSafeHttpUrl(
        currentUrl,
        { lookup }
      )

      const remainingMs = Math.max(
        1,
        CHECK_TIMEOUT_MS - Math.round(performance.now() - startTime)
      )

      response = await requestFn({
        parsedUrl,
        pinnedIp,
        family,
        timeoutMs: remainingMs,
        headers: {
          'User-Agent': 'WebsiteUptimeMonitor/1.0',
        },
      })

      if (!REDIRECT_STATUS_CODES.has(response.status)) {
        break
      }

      const location = response.headers.location
      if (!location) {
        const elapsedMs = Math.round(performance.now() - startTime)
        checkPayload = buildCheckPayload({
          websiteId: website.id,
          status: elapsedMs >= SLOW_THRESHOLD_MS ? 'SLOW' : 'UP',
          statusCode: response.status,
          responseTimeMs: elapsedMs,
        })
        break
      }

      if (redirectCount === MAX_REDIRECTS) {
        checkPayload = buildCheckPayload({
          websiteId: website.id,
          status: 'DOWN',
          statusCode: response.status,
          responseTimeMs: Math.round(performance.now() - startTime),
          errorType: 'TOO_MANY_REDIRECTS',
          errorMessage: `Exceeded maximum of ${MAX_REDIRECTS} redirects.`,
        })
        break
      }

      currentUrl = new URL(location, currentUrl).href
    }

    if (!checkPayload) {
      const elapsedMs = Math.round(performance.now() - startTime)

      if (response.status >= 500) {
        checkPayload = buildCheckPayload({
          websiteId: website.id,
          status: 'DOWN',
          statusCode: response.status,
          responseTimeMs: elapsedMs,
          errorType: 'HTTP_5XX',
          errorMessage: `Target responded with HTTP ${response.status}.`,
        })
      } else {
        checkPayload = buildCheckPayload({
          websiteId: website.id,
          status: elapsedMs >= SLOW_THRESHOLD_MS ? 'SLOW' : 'UP',
          statusCode: response.status,
          responseTimeMs: elapsedMs,
        })
      }
    }
  } catch (error) {
    if (error instanceof AppError) {
      throw error
    }

    if (error.isDnsFailure) {
      checkPayload = buildCheckPayload({
        websiteId: website.id,
        status: 'DOWN',
        errorType: 'DNS_ERROR',
        errorMessage: 'Failed to resolve website hostname.',
      })
    } else if (error.name === 'AbortError') {
      checkPayload = buildCheckPayload({
        websiteId: website.id,
        status: 'DOWN',
        errorType: 'TIMEOUT',
        errorMessage: `Request timed out after ${CHECK_TIMEOUT_MS} ms.`,
      })
    } else {
      checkPayload = buildCheckPayload({
        websiteId: website.id,
        status: 'DOWN',
        errorType: 'CONNECTION_ERROR',
        errorMessage: 'Unable to connect to the target website.',
      })
    }
  }

const savedCheck = await saveCheck(checkPayload)

  const evaluateIncident =
    options.evaluateIncident ||
    (options.saveCheck ? null : evaluateIncidentForCheck)

  if (evaluateIncident) {
    await evaluateIncident(savedCheck)
  }

  return savedCheck}