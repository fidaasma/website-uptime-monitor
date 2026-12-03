export const RANGE_TO_HOURS = {
  '1h': 1,
  '6h': 6,
  '24h': 24,
  '7d': 24 * 7,
  '30d': 24 * 30,
}

const DEFAULT_INTERVAL_SECONDS = 60
const GRACE_MS = 15_000
const MIN_EVIDENCE_CARRY_MS = 30_000
const MIN_OBSERVED_EVIDENCE_FLOOR_MS = 10_000

export function getRangeWindow(range = '24h', nowMs = Date.now()) {
  const hours = RANGE_TO_HOURS[range] || RANGE_TO_HOURS['24h']
  const windowEndMs = nowMs
  const windowStartMs = windowEndMs - hours * 60 * 60 * 1000
  return {
    range: RANGE_TO_HOURS[range] ? range : '24h',
    hours,
    windowStartMs,
    windowEndMs,
    totalWindowMs: windowEndMs - windowStartMs,
  }
}

export function getEvidenceWindowMs(checkIntervalSeconds) {
  const intervalSeconds =
    Number(checkIntervalSeconds) > 0
      ? Number(checkIntervalSeconds)
      : DEFAULT_INTERVAL_SECONDS
  const intervalMs = intervalSeconds * 1000
  return Math.max(intervalMs * 2 + GRACE_MS, MIN_EVIDENCE_CARRY_MS)
}

function isAvailableStatus(status) {
  return status === 'UP' || status === 'SLOW'
}

export function calculateWebsiteUptimeMetrics(
  checks = [],
  {
    checkIntervalSeconds = DEFAULT_INTERVAL_SECONDS,
    range = '24h',
    nowMs = Date.now(),
  } = {}
) {
  const { windowStartMs, windowEndMs, totalWindowMs } = getRangeWindow(
    range,
    nowMs
  )
  const intervalMs =
    (Number(checkIntervalSeconds) > 0
      ? Number(checkIntervalSeconds)
      : DEFAULT_INTERVAL_SECONDS) * 1000
  const maxCarryMs = getEvidenceWindowMs(checkIntervalSeconds)

  if (!Array.isArray(checks) || checks.length === 0) {
    return {
      reporting_period: range,
      uptime_percentage: null,
      available_duration_ms: 0,
      unavailable_duration_ms: 0,
      observed_duration_ms: 0,
      unknown_duration_ms: totalWindowMs,
      has_sufficient_evidence: false,
    }
  }

  // Normalize, filter invalid dates / future checks beyond windowEndMs,
  // and sort deterministically by (checkedAtMs ASC, id ASC).
  const sortedChecks = checks
    .map((check, index) => ({
      id: check.id ?? index,
      status: check.status,
      timeMs: new Date(check.checked_at).getTime(),
    }))
    .filter(
      (check) =>
        !Number.isNaN(check.timeMs) &&
        check.timeMs <= windowEndMs &&
        (isAvailableStatus(check.status) || check.status === 'DOWN')
    )
    .sort((a, b) => {
      if (a.timeMs !== b.timeMs) return a.timeMs - b.timeMs
      return Number(a.id) - Number(b.id)
    })

  if (sortedChecks.length === 0) {
    return {
      reporting_period: range,
      uptime_percentage: null,
      available_duration_ms: 0,
      unavailable_duration_ms: 0,
      observed_duration_ms: 0,
      unknown_duration_ms: totalWindowMs,
      has_sufficient_evidence: false,
    }
  }

  let availableMs = 0
  let unavailableMs = 0

  for (let i = 0; i < sortedChecks.length; i += 1) {
    const current = sortedChecks[i]
    const nextTimeMs =
      i + 1 < sortedChecks.length ? sortedChecks[i + 1].timeMs : windowEndMs

    // Duplicate timestamps produce 0 duration; the latest check at that
    // timestamp carries forward to the next distinct timestamp.
    if (nextTimeMs <= current.timeMs) {
      continue
    }

    const validUntilMs = Math.min(nextTimeMs, current.timeMs + maxCarryMs)
    const clippedStartMs = Math.max(current.timeMs, windowStartMs)
    const clippedEndMs = Math.min(validUntilMs, windowEndMs)

    if (clippedEndMs > clippedStartMs) {
      const durationMs = clippedEndMs - clippedStartMs
      if (isAvailableStatus(current.status)) {
        availableMs += durationMs
      } else if (current.status === 'DOWN') {
        unavailableMs += durationMs
      }
    }
  }

  const observedMs = availableMs + unavailableMs
  const unknownMs = Math.max(0, totalWindowMs - observedMs)
  const minEvidenceRequiredMs = Math.min(
    intervalMs,
    MIN_OBSERVED_EVIDENCE_FLOOR_MS
  )
  const hasSufficientEvidence = observedMs >= minEvidenceRequiredMs

  return {
    reporting_period: range,
    uptime_percentage: hasSufficientEvidence
      ? Number(((availableMs / observedMs) * 100).toFixed(2))
      : null,
    available_duration_ms: availableMs,
    unavailable_duration_ms: unavailableMs,
    observed_duration_ms: observedMs,
    unknown_duration_ms: unknownMs,
    has_sufficient_evidence: hasSufficientEvidence,
  }
}

export function aggregateOverallUptime(websiteMetricsList = [], range = '24h') {
  let totalAvailableMs = 0
  let totalUnavailableMs = 0
  let totalObservedMs = 0
  let totalUnknownMs = 0
  let anySufficientEvidence = false

  for (const metrics of websiteMetricsList) {
    if (!metrics) continue
    totalAvailableMs += metrics.available_duration_ms || 0
    totalUnavailableMs += metrics.unavailable_duration_ms || 0
    totalObservedMs += metrics.observed_duration_ms || 0
    totalUnknownMs += metrics.unknown_duration_ms || 0
    if (metrics.has_sufficient_evidence) {
      anySufficientEvidence = true
    }
  }

  const hasSufficientEvidence = anySufficientEvidence && totalObservedMs > 0

  return {
    reporting_period: range,
    overall_uptime_percentage: hasSufficientEvidence
      ? Number(((totalAvailableMs / totalObservedMs) * 100).toFixed(2))
      : null,
    available_duration_ms: totalAvailableMs,
    unavailable_duration_ms: totalUnavailableMs,
    observed_duration_ms: totalObservedMs,
    unknown_duration_ms: totalUnknownMs,
    has_sufficient_evidence: hasSufficientEvidence,
  }
}