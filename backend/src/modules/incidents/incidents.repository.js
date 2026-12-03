import { pool } from '../../config/database.js'

const INCIDENT_COLUMNS =
  'i.id, i.website_id, w.name AS website_name, w.url AS website_url, i.started_at, i.resolved_at, i.status, i.created_at'

export async function evaluateIncidentInTransaction({
  websiteId,
  checkStatus,
  checkedAt,
  failureThreshold,
}) {
  const connection = await pool.getConnection()

  try {
    await connection.beginTransaction()

    // Lock the parent website row so concurrent checks for the same website
    // cannot race and create duplicate OPEN incidents.
    await connection.execute(
      `SELECT id FROM websites WHERE id = ? FOR UPDATE`,
      [websiteId]
    )

    const [openRows] = await connection.execute(
      `SELECT id, website_id, started_at, resolved_at, status, created_at
       FROM incidents
       WHERE website_id = ? AND status = 'OPEN'
       ORDER BY id DESC
       LIMIT 1`,
      [websiteId]
    )
    const openIncident = openRows[0] || null

    if (checkStatus === 'DOWN') {
      if (openIncident) {
        await connection.commit()
        return { action: 'already_open', incident: openIncident }
      }

      const limit = Math.max(1, Number(failureThreshold) || 2)
      const [recentChecks] = await connection.query(
        `SELECT id, status, checked_at
         FROM monitoring_checks
         WHERE website_id = ?
         ORDER BY checked_at DESC, id DESC
         LIMIT ?`,
        [websiteId, limit]
      )

      const hasEnoughFailures =
        recentChecks.length >= limit &&
        recentChecks.every((check) => check.status === 'DOWN')

      if (!hasEnoughFailures) {
        await connection.commit()
        return { action: 'below_threshold', incident: null }
      }

      const startedAt =
        recentChecks[recentChecks.length - 1]?.checked_at || checkedAt

      const [insertResult] = await connection.execute(
        `INSERT INTO incidents (website_id, started_at, status)
         VALUES (?, ?, 'OPEN')`,
        [websiteId, startedAt]
      )

      const [createdRows] = await connection.execute(
        `SELECT id, website_id, started_at, resolved_at, status, created_at
         FROM incidents
         WHERE id = ?`,
        [insertResult.insertId]
      )

      await connection.commit()
      return { action: 'opened', incident: createdRows[0] }
    }

    // Website responded (UP or SLOW) -> resolve any open incident
    if (openIncident) {
      await connection.execute(
        `UPDATE incidents
         SET status = 'RESOLVED', resolved_at = ?
         WHERE id = ? AND status = 'OPEN'`,
        [checkedAt, openIncident.id]
      )

      const [resolvedRows] = await connection.execute(
        `SELECT id, website_id, started_at, resolved_at, status, created_at
         FROM incidents
         WHERE id = ?`,
        [openIncident.id]
      )

      await connection.commit()
      return { action: 'resolved', incident: resolvedRows[0] }
    }

    await connection.commit()
    return { action: 'no_change', incident: null }
  } catch (error) {
    await connection.rollback()
    throw error
  } finally {
    connection.release()
  }
}

export async function findAllIncidents(filters = {}) {
  const conditions = []
  const params = []

  if (filters.status) {
    conditions.push('i.status = ?')
    params.push(filters.status)
  }

  if (filters.websiteId) {
    conditions.push('i.website_id = ?')
    params.push(filters.websiteId)
  }

  const whereClause =
    conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : ''

  const [rows] = await pool.execute(
    `SELECT ${INCIDENT_COLUMNS}
     FROM incidents i
     INNER JOIN websites w ON w.id = i.website_id
     ${whereClause}
     ORDER BY i.started_at DESC, i.id DESC`,
    params
  )

  return rows
}

export async function findIncidentById(id) {
  const [rows] = await pool.execute(
    `SELECT ${INCIDENT_COLUMNS}
     FROM incidents i
     INNER JOIN websites w ON w.id = i.website_id
     WHERE i.id = ?`,
    [id]
  )

  return rows[0] || null
}

export async function findChecksForIncident({ websiteId, startedAt, resolvedAt }) {
  const [rows] = await pool.query(
    `SELECT id, website_id, status, status_code, response_time_ms, error_type, error_message, checked_at
     FROM monitoring_checks
     WHERE website_id = ?
       AND checked_at >= DATE_SUB(?, INTERVAL 15 MINUTE)
       AND checked_at <= COALESCE(?, NOW(3))
     ORDER BY checked_at DESC, id DESC
     LIMIT 50`,
    [websiteId, startedAt, resolvedAt || null]
  )

  return rows
}