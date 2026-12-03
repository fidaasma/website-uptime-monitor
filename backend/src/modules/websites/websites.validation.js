import { AppError } from '../../utils/appError.js'

const MAX_NAME_LENGTH = 150
const MAX_URL_LENGTH = 750
const DEFAULT_INTERVAL_SECONDS = 60
const MIN_INTERVAL_SECONDS = 10
const MAX_INTERVAL_SECONDS = 86400

export function validateWebsiteId(rawId) {
  if (typeof rawId !== 'string' || !/^[1-9]\d*$/.test(rawId)) {
    throw new AppError('Website ID must be a positive integer.', 400)
  }

  const parsedId = Number(rawId)
  if (!Number.isSafeInteger(parsedId) || parsedId <= 0) {
    throw new AppError('Website ID is out of range.', 400)
  }

  return parsedId
}

export function validateCreateWebsiteInput(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw new AppError('Request body must be a JSON object.', 400)
  }

  const { name, url, check_interval_seconds } = body

  if (typeof name !== 'string' || name.trim().length === 0) {
    throw new AppError('Website name is required.', 400)
  }

  const trimmedName = name.trim()
  if (trimmedName.length > MAX_NAME_LENGTH) {
    throw new AppError(
      `Website name must not exceed ${MAX_NAME_LENGTH} characters.`,
      400
    )
  }

  if (typeof url !== 'string' || url.trim().length === 0) {
    throw new AppError('Website URL is required.', 400)
  }

  const trimmedUrl = url.trim()
  if (trimmedUrl.length > MAX_URL_LENGTH) {
    throw new AppError(
      `Website URL must not exceed ${MAX_URL_LENGTH} characters.`,
      400
    )
  }

  let parsedUrl
  try {
    parsedUrl = new URL(trimmedUrl)
  } catch {
    throw new AppError('Website URL is malformed.', 400)
  }

  if (parsedUrl.protocol !== 'http:' && parsedUrl.protocol !== 'https:') {
    throw new AppError('Only http:// and https:// URLs are allowed.', 400)
  }

  if (!parsedUrl.hostname) {
    throw new AppError('Website URL must include a valid hostname.', 400)
  }

  let interval = DEFAULT_INTERVAL_SECONDS
  if (check_interval_seconds !== undefined) {
    if (
      typeof check_interval_seconds !== 'number' ||
      !Number.isInteger(check_interval_seconds)
    ) {
      throw new AppError(
        'check_interval_seconds must be an integer.',
        400
      )
    }

    if (
      check_interval_seconds < MIN_INTERVAL_SECONDS ||
      check_interval_seconds > MAX_INTERVAL_SECONDS
    ) {
      throw new AppError(
        `check_interval_seconds must be between ${MIN_INTERVAL_SECONDS} and ${MAX_INTERVAL_SECONDS} seconds.`,
        400
      )
    }

    interval = check_interval_seconds
  }

  // Normalize trailing slash on root/path for consistent storage
  const normalizedUrl = parsedUrl.href.replace(/\/+$/, '')

  return {
    name: trimmedName,
    url: normalizedUrl,
    check_interval_seconds: interval,
  }
}