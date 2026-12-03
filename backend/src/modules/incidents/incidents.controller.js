import {
  getIncidentWithChecks,
  listIncidents,
} from './incidents.service.js'
import {
  validateIncidentFilters,
  validateIncidentId,
} from './incidents.validation.js'

export async function handleListIncidents(req, res, next) {
  try {
    const filters = validateIncidentFilters(req.query)
    const incidents = await listIncidents(filters)

    res.status(200).json({
      status: 'ok',
      data: incidents,
    })
  } catch (error) {
    next(error)
  }
}

export async function handleGetIncidentById(req, res, next) {
  try {
    const incidentId = validateIncidentId(req.params.id)
    const incident = await getIncidentWithChecks(incidentId)

    res.status(200).json({
      status: 'ok',
      data: incident,
    })
  } catch (error) {
    next(error)
  }
}