import { AppError } from '../../utils/appError.js'

const VALID_INCIDENT_STATUSES = new Set(['OPEN', 'RESOLVED'])

export function validateIncidentId(rawId) {
  if (typeof rawId !== 'string' || !/^[1-9]\d*$/.test(rawId)) {
    throw new AppError('Incident ID must be a positive integer.', 400)
  }

  const parsed = Number(rawId)
  if (!Number.isSafeInteger(parsed) || parsed <= 0) {
    throw new AppError('Incident ID is out of range.', 400)
  }

  return parsed
}

export function validateIncidentFilters(query = {}) {
  const filters = {}

  if (query.status !== undefined) {
    if (
      typeof query.status !== 'string' ||
      !VALID_INCIDENT_STATUSES.has(query.status.toUpperCase())
    ) {
      throw new AppError('status must be OPEN or RESOLVED.', 400)
    }
    filters.status = query.status.toUpperCase()
  }

  if (query.website_id !== undefined) {
    if (
      typeof query.website_id !== 'string' ||
      !/^[1-9]\d*$/.test(query.website_id)
    ) {
      throw new AppError('website_id must be a positive integer.', 400)
    }
    filters.websiteId = Number(query.website_id)
  }

  return filters
}