import { pool } from '../../config/database.js'

const WEBSITE_COLUMNS =
  'id, name, url, check_interval_seconds, created_at, updated_at'

export async function insertWebsite({ name, url, check_interval_seconds }) {
  const [result] = await pool.execute(
    `INSERT INTO websites (name, url, check_interval_seconds)
     VALUES (?, ?, ?)`,
    [name, url, check_interval_seconds]
  )

  return findActiveWebsiteById(result.insertId)
}

export async function findAllActiveWebsites() {
  const [rows] = await pool.execute(
    `WITH latest_checks AS (
       SELECT
         mc.website_id,
         mc.status,
         mc.response_time_ms,
         mc.checked_at,
         ROW_NUMBER() OVER (
           PARTITION BY mc.website_id
           ORDER BY mc.checked_at DESC, mc.id DESC
         ) AS rn
       FROM monitoring_checks mc
     )
     SELECT
       w.id,
       w.name,
       w.url,
       w.check_interval_seconds,
       w.created_at,
       w.updated_at,
       lc.status AS latest_status,
       lc.response_time_ms AS latest_response_time_ms,
       lc.checked_at AS latest_checked_at
     FROM websites w
     LEFT JOIN latest_checks lc
       ON lc.website_id = w.id AND lc.rn = 1
     WHERE w.is_active = TRUE
     ORDER BY w.created_at DESC, w.id DESC`
  )

  return rows
}

export async function findChecksForActiveWebsitesInWindow(
  windowStartDate,
  windowEndDate
) {
  const [rows] = await pool.execute(
    `WITH pre_window_checks AS (
       SELECT
         mc.id,
         mc.website_id,
         mc.status,
         mc.checked_at,
         ROW_NUMBER() OVER (
           PARTITION BY mc.website_id
           ORDER BY mc.checked_at DESC, mc.id DESC
         ) AS rn
       FROM monitoring_checks mc
       INNER JOIN websites w ON w.id = mc.website_id
       WHERE w.is_active = TRUE
         AND mc.checked_at < ?
     )
     SELECT id, website_id, status, checked_at
     FROM pre_window_checks
     WHERE rn = 1
     UNION ALL
     SELECT mc.id, mc.website_id, mc.status, mc.checked_at
     FROM monitoring_checks mc
     INNER JOIN websites w ON w.id = mc.website_id
     WHERE w.is_active = TRUE
       AND mc.checked_at >= ?
       AND mc.checked_at <= ?
     ORDER BY website_id ASC, checked_at ASC, id ASC`,
    [windowStartDate, windowStartDate, windowEndDate]
  )

  return rows
}

export async function findActiveWebsiteById(id) {
  const [rows] = await pool.execute(
    `SELECT ${WEBSITE_COLUMNS}
     FROM websites
     WHERE id = ? AND is_active = TRUE`,
    [id]
  )

  return rows[0] || null
}

export async function deactivateWebsiteById(id) {
  const [result] = await pool.execute(
    `UPDATE websites
     SET is_active = FALSE
     WHERE id = ? AND is_active = TRUE`,
    [id]
  )

  return result.affectedRows > 0
}

export async function findWebsiteByUrl(url) {
  const [rows] = await pool.execute(
    `SELECT id, name, url, check_interval_seconds, is_active, created_at, updated_at
     FROM websites
     WHERE url = ?
     LIMIT 1`,
    [url]
  )

  return rows[0] || null
}

export async function reactivateWebsiteById(id, { name, check_interval_seconds }) {
  await pool.execute(
    `UPDATE websites
     SET name = ?, check_interval_seconds = ?, is_active = TRUE
     WHERE id = ?`,
    [name, check_interval_seconds, id]
  )

  return findActiveWebsiteById(id)
}