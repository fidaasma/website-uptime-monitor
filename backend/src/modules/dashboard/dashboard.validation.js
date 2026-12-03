import { AppError } from '../../utils/appError.js'

const RANGE_TO_HOURS = {
  '1h': 1,
  '6h': 6,
  '24h': 24,
  '7d': 24 * 7,
  '30d': 24 * 30,
}

export function validateTimeRange(rawRange) {
  if (rawRange === undefined) {
    return { range: '24h', hours: RANGE_TO_HOURS['24h'] }
  }

  if (typeof rawRange !== 'string' || !RANGE_TO_HOURS[rawRange]) {
    throw new AppError(
      'Invalid range. Allowed values: 1h, 6h, 24h, 7d, 30d.',
      400
    )
  }

  return { range: rawRange, hours: RANGE_TO_HOURS[rawRange] }
}

export function validateRecentLimit(rawLimit) {
  if (rawLimit === undefined) {
    return 10
  }

  if (Array.isArray(rawLimit)) {
    throw new AppError('limit must be a positive integer.', 400)
  }

  const trimmed = String(rawLimit).trim()
  if (trimmed.length === 0 || !/^[1-9][0-9]*$/.test(trimmed)) {
    throw new AppError('limit must be a positive integer.', 400)
  }

  const parsed = Number(trimmed)
  if (!Number.isSafeInteger(parsed) || parsed <= 0) {
    throw new AppError('limit must be a positive integer.', 400)
  }

  if (parsed > 50) {
    throw new AppError('limit must not exceed 50.', 400)
  }

  return parsed
}