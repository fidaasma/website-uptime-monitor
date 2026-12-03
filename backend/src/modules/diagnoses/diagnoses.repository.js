import { pool } from '../../config/database.js'

const DIAGNOSIS_COLUMNS =
  'id, incident_id, check_id, explanation, probable_cause, suggested_actions, created_at'

function parseSuggestedActions(rawValue) {
  if (Array.isArray(rawValue)) return rawValue
  if (typeof rawValue !== 'string') return []

  try {
    const parsed = JSON.parse(rawValue)
    return Array.isArray(parsed) ? parsed : [rawValue]
  } catch {
    return rawValue.trim() ? [rawValue] : []
  }
}

function formatDiagnosisRow(row) {
  if (!row) return null
  return {
    id: row.id,
    incident_id: row.incident_id,
    check_id: row.check_id,
    explanation: row.explanation,
    probable_cause: row.probable_cause,
    suggested_actions: parseSuggestedActions(row.suggested_actions),
    created_at: row.created_at,
  }
}

export async function findDiagnosisById(id) {
  const [rows] = await pool.execute(
    `SELECT ${DIAGNOSIS_COLUMNS}
     FROM ai_diagnoses
     WHERE id = ?`,
    [id]
  )

  return formatDiagnosisRow(rows[0] || null)
}

export async function insertDiagnosis({
  incident_id,
  check_id = null,
  explanation,
  probable_cause,
  suggested_actions,
}) {
  const serializedActions = JSON.stringify(suggested_actions)

  const [result] = await pool.execute(
    `INSERT INTO ai_diagnoses (
       incident_id,
       check_id,
       explanation,
       probable_cause,
       suggested_actions
     )
     VALUES (?, ?, ?, ?, ?)`,
    [incident_id, check_id, explanation, probable_cause, serializedActions]
  )

  return findDiagnosisById(result.insertId)
}

export async function findDiagnosesByIncidentId(incidentId) {
  const [rows] = await pool.execute(
    `SELECT ${DIAGNOSIS_COLUMNS}
     FROM ai_diagnoses
     WHERE incident_id = ?
     ORDER BY created_at DESC, id DESC`,
    [incidentId]
  )

  return rows.map(formatDiagnosisRow)
}