const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api'

async function request(endpoint, options = {}) {
  const url = `${API_BASE_URL}${endpoint}`

  const config = {
    headers: {
      'Content-Type': 'application/json',
      ...options.headers,
    },
    ...options,
  }

  let response
  try {
    response = await fetch(url, config)
  } catch {
    throw new Error(
      'Unable to reach the server. Please make sure the backend is running.'
    )
  }

  let payload = null
  try {
    payload = await response.json()
  } catch {
    payload = null
  }

  if (!response.ok) {
    const message =
      payload?.message || `Request failed with status ${response.status}`
    throw new Error(message)
  }

  return payload
}

const ALLOWED_RANGES = new Set(['1h', '6h', '24h', '7d', '30d'])

function validateRange(range) {
  if (typeof range !== 'string' || !ALLOWED_RANGES.has(range)) {
    throw new Error('Invalid range. Allowed values: 1h, 6h, 24h, 7d, 30d.')
  }
  return range
}

function validatePositiveId(id, label = 'ID') {
  const normalizedId = String(id ?? '').trim()
  if (!/^[1-9][0-9]*$/.test(normalizedId)) {
    throw new Error(`A valid positive ${label} is required.`)
  }
  return normalizedId
}

export async function getWebsites(range = '24h') {
  const validRange = validateRange(range)
  const params = new URLSearchParams({ range: validRange })
  const result = await request(`/websites?${params.toString()}`)
  return result.data || []
}

export async function getWebsiteById(id) {
  const result = await request(`/websites/${id}`)
  return result.data
}

export async function createWebsite(data) {
  const result = await request('/websites', {
    method: 'POST',
    body: JSON.stringify(data),
  })
  return result.data
}

export async function deleteWebsite(id) {
  return request(`/websites/${id}`, {
    method: 'DELETE',
  })
}

export async function getDashboardSummary(range = '24h') {
  const validRange = validateRange(range)
  const params = new URLSearchParams({ range: validRange })
  const result = await request(`/dashboard/summary?${params.toString()}`)
  return result.data
}

export async function getWebsiteResponseTimes(websiteId, range = '24h') {
  const normalizedId = validatePositiveId(websiteId, 'website ID')
  const validRange = validateRange(range)
  const params = new URLSearchParams({ range: validRange })
  const result = await request(
    `/dashboard/websites/${encodeURIComponent(normalizedId)}/response-times?${params.toString()}`
  )
  return result.data
}

export async function getRecentIncidents(limit = 5) {
  const parsedLimit = Number(limit)
  if (!Number.isInteger(parsedLimit) || parsedLimit < 1 || parsedLimit > 50) {
    throw new Error('limit must be an integer between 1 and 50.')
  }

  const params = new URLSearchParams({ limit: String(parsedLimit) })
  const result = await request(`/dashboard/incidents/recent?${params.toString()}`)
  return result.data || []
}

export async function checkWebsite(id) {
  const normalizedId = validatePositiveId(id, 'website ID')
  const result = await request(
    `/websites/${encodeURIComponent(normalizedId)}/check`,
    {
      method: 'POST',
    }
  )
  return result.data
}

export async function diagnoseIncident(id) {
  const normalizedId = validatePositiveId(id, 'incident ID')
  const result = await request(
    `/incidents/${encodeURIComponent(normalizedId)}/diagnose`,
    {
      method: 'POST',
    }
  )
  return result.data
}

export async function getIncidentDiagnoses(id) {
  const normalizedId = validatePositiveId(id, 'incident ID')
  const result = await request(
    `/incidents/${encodeURIComponent(normalizedId)}/diagnoses`
  )
  return result.data || []
}