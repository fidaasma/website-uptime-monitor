import { pool } from '../../config/database.js'

const CHECK_COLUMNS =
  'id, website_id, status, status_code, response_time_ms, error_type, error_message, checked_at'

export async function findMonitoringCheckById(id) {
  const [rows] = await pool.execute(
    `SELECT ${CHECK_COLUMNS}
     FROM monitoring_checks
     WHERE id = ?`,
    [id]
  )

  return rows[0] || null
}

export async function insertMonitoringCheck({
  website_id,
  status,
  status_code = null,
  response_time_ms = null,
  error_type = null,
  error_message = null,
  checked_at = new Date(),
}) {
  const [result] = await pool.execute(
    `INSERT INTO monitoring_checks (
       website_id,
       status,
       status_code,
       response_time_ms,
       error_type,
       error_message,
       checked_at
     )
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [
      website_id,
      status,
      status_code,
      response_time_ms,
      error_type,
      error_message,
      checked_at,
    ]
  )

  return findMonitoringCheckById(result.insertId)
}

export async function findActiveWebsitesWithLastCheck() {
  const [rows] = await pool.execute(
    `SELECT
       w.id,
       w.name,
       w.url,
       w.check_interval_seconds,
       MAX(mc.checked_at) AS last_checked_at
     FROM websites w
     LEFT JOIN monitoring_checks mc ON mc.website_id = w.id
     WHERE w.is_active = TRUE
     GROUP BY w.id, w.name, w.url, w.check_interval_seconds
     ORDER BY w.id ASC`
  )

  return rows
}