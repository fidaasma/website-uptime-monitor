import { pool } from '../../config/database.js'

export async function findActiveWebsitesLatestStatus() {
  const [rows] = await pool.execute(
    `WITH latest_checks AS (
       SELECT
         mc.website_id,
         mc.status,
         ROW_NUMBER() OVER (
           PARTITION BY mc.website_id
           ORDER BY mc.checked_at DESC, mc.id DESC
         ) AS rn
       FROM monitoring_checks mc
     )
     SELECT
       w.id,
       w.check_interval_seconds,
       lc.status AS latest_status
     FROM websites w
     LEFT JOIN latest_checks lc
       ON lc.website_id = w.id AND lc.rn = 1
     WHERE w.is_active = TRUE`
  )

  return rows
}

export async function countOpenIncidents() {
  const [rows] = await pool.execute(
    `SELECT COUNT(*) AS open_incidents
     FROM incidents
     WHERE status = 'OPEN'`
  )

  return Number(rows[0]?.open_incidents || 0)
}

export async function findChecksForSingleWebsiteInWindow(
  websiteId,
  windowStartDate,
  windowEndDate
) {
  const [rows] = await pool.execute(
    `SELECT id, website_id, status, checked_at
     FROM (
       SELECT id, website_id, status, checked_at
       FROM monitoring_checks
       WHERE website_id = ? AND checked_at < ?
       ORDER BY checked_at DESC, id DESC
       LIMIT 1
     ) AS pre_window
     UNION ALL
     SELECT id, website_id, status, checked_at
     FROM monitoring_checks
     WHERE website_id = ?
       AND checked_at >= ?
       AND checked_at <= ?
     ORDER BY checked_at ASC, id ASC`,
    [websiteId, windowStartDate, websiteId, windowStartDate, windowEndDate]
  )

  return rows
}

export async function findResponseTimeHistory(websiteId, hours) {
  const [rows] = await pool.query(
    `SELECT
       id,
       status,
       status_code,
       response_time_ms,
       checked_at
     FROM monitoring_checks
     WHERE website_id = ?
       AND checked_at >= DATE_SUB(NOW(3), INTERVAL ? HOUR)
     ORDER BY checked_at ASC, id ASC`,
    [websiteId, hours]
  )

  return rows
}

export async function findRecentIncidents(limit) {
  const [rows] = await pool.query(
    `SELECT
       i.id,
       i.website_id,
       w.name AS website_name,
       w.url AS website_url,
       i.started_at,
       i.resolved_at,
       i.status,
       i.created_at
     FROM incidents i
     INNER JOIN websites w ON w.id = i.website_id
     ORDER BY i.started_at DESC, i.id DESC
     LIMIT ?`,
    [limit]
  )

  return rows
}