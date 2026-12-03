import { env } from '../../config/env.js'
import { AppError } from '../../utils/appError.js'
import {
  evaluateIncidentInTransaction,
  findAllIncidents,
  findChecksForIncident,
  findIncidentById,
} from './incidents.repository.js'

export async function evaluateIncidentForCheck(checkRecord, options = {}) {
  if (!checkRecord || !checkRecord.website_id) {
    return { action: 'no_change', incident: null }
  }

  const failureThreshold =
    options.failureThreshold || env.monitor.incidentFailureThreshold
  const evaluateTx = options.evaluateTx || evaluateIncidentInTransaction

  return evaluateTx({
    websiteId: checkRecord.website_id,
    checkStatus: checkRecord.status,
    checkedAt: checkRecord.checked_at || new Date(),
    failureThreshold,
  })
}

export async function listIncidents(filters = {}, options = {}) {
  const findAll = options.findAllIncidents || findAllIncidents
  return findAll(filters)
}

export async function getIncidentWithChecks(id, options = {}) {
  const findById = options.findIncidentById || findIncidentById
  const findChecks = options.findChecksForIncident || findChecksForIncident

  const incident = await findById(id)
  if (!incident) {
    throw new AppError('Incident not found.', 404)
  }

  const monitoringChecks = await findChecks({
    websiteId: incident.website_id,
    startedAt: incident.started_at,
    resolvedAt: incident.resolved_at,
  })

  return {
    ...incident,
    monitoring_checks: monitoringChecks,
  }
}