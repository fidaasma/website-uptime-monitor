import { validateIncidentId } from '../incidents/incidents.validation.js'
import {
  diagnoseIncident,
  getIncidentDiagnoses,
} from './diagnoses.service.js'

export async function handleDiagnoseIncident(req, res, next) {
  try {
    const incidentId = validateIncidentId(req.params.id)
    const diagnosis = await diagnoseIncident(incidentId)

    res.status(201).json({
      status: 'ok',
      data: diagnosis,
    })
  } catch (error) {
    next(error)
  }
}

export async function handleGetIncidentDiagnoses(req, res, next) {
  try {
    const incidentId = validateIncidentId(req.params.id)
    const diagnoses = await getIncidentDiagnoses(incidentId)

    res.status(200).json({
      status: 'ok',
      data: diagnoses,
    })
  } catch (error) {
    next(error)
  }
}