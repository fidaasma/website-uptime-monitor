import test from 'node:test'
import assert from 'node:assert/strict'
import {
  aggregateOverallUptime,
  calculateWebsiteUptimeMetrics,
} from '../src/utils/uptimeCalculator.js'

const NOW = Date.parse('2026-12-03T12:00:00.000Z')
const SEC = 1000
const MIN = 60 * SEC

test('all UP checks yield 100% uptime over observed duration', () => {
  const checks = [
    { id: 1, status: 'UP', checked_at: new Date(NOW - 3 * MIN) },
    { id: 2, status: 'UP', checked_at: new Date(NOW - 2 * MIN) },
    { id: 3, status: 'UP', checked_at: new Date(NOW - 1 * MIN) },
  ]

  const res = calculateWebsiteUptimeMetrics(checks, {
    checkIntervalSeconds: 60,
    range: '1h',
    nowMs: NOW,
  })

  assert.equal(res.uptime_percentage, 100)
  assert.equal(res.available_duration_ms, 3 * MIN)
  assert.equal(res.unavailable_duration_ms, 0)
  assert.equal(res.has_sufficient_evidence, true)
})

test('all DOWN checks yield 0% uptime', () => {
  const checks = [
    { id: 1, status: 'DOWN', checked_at: new Date(NOW - 2 * MIN) },
    { id: 2, status: 'DOWN', checked_at: new Date(NOW - 1 * MIN) },
  ]

  const res = calculateWebsiteUptimeMetrics(checks, {
    checkIntervalSeconds: 60,
    range: '1h',
    nowMs: NOW,
  })

  assert.equal(res.uptime_percentage, 0)
  assert.equal(res.available_duration_ms, 0)
  assert.equal(res.unavailable_duration_ms, 2 * MIN)
})

test('mixed UP, SLOW, and DOWN checks with unequal intervals weight by duration', () => {
  // 20s UP + 40s SLOW = 60s available; 60s DOWN = 60s unavailable -> 50%
  const checks = [
    { id: 1, status: 'UP', checked_at: new Date(NOW - 120 * SEC) },
    { id: 2, status: 'SLOW', checked_at: new Date(NOW - 100 * SEC) },
    { id: 3, status: 'DOWN', checked_at: new Date(NOW - 60 * SEC) },
  ]

  const res = calculateWebsiteUptimeMetrics(checks, {
    checkIntervalSeconds: 60,
    range: '1h',
    nowMs: NOW,
  })

  assert.equal(res.available_duration_ms, 60 * SEC)
  assert.equal(res.unavailable_duration_ms, 60 * SEC)
  assert.equal(res.uptime_percentage, 50)
})

test('long gaps beyond evidence window are treated as unknown, not UP or DOWN', () => {
  // 60s interval -> maxCarryMs = 135s
  // Gap between check 1 (20m ago) and check 2 (2m ago) is 18m -> only 135s observed from check 1
  const checks = [
    { id: 1, status: 'UP', checked_at: new Date(NOW - 20 * MIN) },
    { id: 2, status: 'DOWN', checked_at: new Date(NOW - 2 * MIN) },
  ]

  const res = calculateWebsiteUptimeMetrics(checks, {
    checkIntervalSeconds: 60,
    range: '1h',
    nowMs: NOW,
  })

  assert.equal(res.available_duration_ms, 135 * SEC)
  assert.equal(res.unavailable_duration_ms, 120 * SEC)
  assert.equal(res.observed_duration_ms, 255 * SEC)
  assert.equal(res.unknown_duration_ms, 60 * MIN - 255 * SEC)
  assert.equal(res.uptime_percentage, 52.94)
})

test('stale monitoring data after last check becomes unknown after evidence window', () => {
  // Last check was 10 minutes ago with 60s interval -> only 135s carried forward
  const checks = [
    { id: 1, status: 'UP', checked_at: new Date(NOW - 10 * MIN) },
  ]

  const res = calculateWebsiteUptimeMetrics(checks, {
    checkIntervalSeconds: 60,
    range: '1h',
    nowMs: NOW,
  })

  assert.equal(res.observed_duration_ms, 135 * SEC)
  assert.equal(res.uptime_percentage, 100)
})

test('no monitoring history or insufficient evidence returns null', () => {
  const empty = calculateWebsiteUptimeMetrics([], {
    checkIntervalSeconds: 60,
    range: '24h',
    nowMs: NOW,
  })
  assert.equal(empty.uptime_percentage, null)
  assert.equal(empty.has_sufficient_evidence, false)

  // Single check right at NOW -> 0ms elapsed
  const zeroElapsed = calculateWebsiteUptimeMetrics(
    [{ id: 1, status: 'UP', checked_at: new Date(NOW) }],
    { checkIntervalSeconds: 60, range: '24h', nowMs: NOW }
  )
  assert.equal(zeroElapsed.uptime_percentage, null)
  assert.equal(zeroElapsed.has_sufficient_evidence, false)
})

test('checks crossing reporting window boundary clip pre-window duration', () => {
  // 1h window starts at NOW - 60m.
  // Check 1 at NOW - 61m (UP) -> carries 1m before boundary (excluded) + 1m after boundary (included)
  const checks = [
    { id: 1, status: 'UP', checked_at: new Date(NOW - 61 * MIN) },
    { id: 2, status: 'DOWN', checked_at: new Date(NOW - 59 * MIN) },
  ]

  const res = calculateWebsiteUptimeMetrics(checks, {
    checkIntervalSeconds: 120, // maxCarry = 255s
    range: '1h',
    nowMs: NOW,
  })

  assert.equal(res.available_duration_ms, 1 * MIN)
  assert.equal(res.unavailable_duration_ms, 255 * SEC)
})

test('handles duplicate timestamps and out-of-order records deterministically', () => {
  const checks = [
    { id: 3, status: 'UP', checked_at: new Date(NOW - 1 * MIN) },
    { id: 2, status: 'DOWN', checked_at: new Date(NOW - 2 * MIN) },
    { id: 1, status: 'UP', checked_at: new Date(NOW - 2 * MIN) }, // older duplicate at same timestamp
  ]

  const res = calculateWebsiteUptimeMetrics(checks, {
    checkIntervalSeconds: 60,
    range: '1h',
    nowMs: NOW,
  })

  // id=2 (DOWN) wins at NOW - 2m -> 1m DOWN, then id=3 (UP) -> 1m UP = 50%
  assert.equal(res.available_duration_ms, 1 * MIN)
  assert.equal(res.unavailable_duration_ms, 1 * MIN)
  assert.equal(res.uptime_percentage, 50)
})

test('overall uptime aggregates durations across websites with different intervals', () => {
  // Site A: 100s available / 100s observed (100%)
  // Site B: 0s available / 300s observed (0%)
  // Duration-weighted overall = 100 / 400 = 25% (NOT simple average 50%)
  const siteA = calculateWebsiteUptimeMetrics(
    [{ id: 1, status: 'UP', checked_at: new Date(NOW - 100 * SEC) }],
    { checkIntervalSeconds: 60, range: '1h', nowMs: NOW }
  )
  const siteB = calculateWebsiteUptimeMetrics(
    [{ id: 2, status: 'DOWN', checked_at: new Date(NOW - 300 * SEC) }],
    { checkIntervalSeconds: 180, range: '1h', nowMs: NOW }
  )

  const overall = aggregateOverallUptime([siteA, siteB], '1h')
  assert.equal(overall.overall_uptime_percentage, 25)
  assert.equal(overall.has_sufficient_evidence, true)
})