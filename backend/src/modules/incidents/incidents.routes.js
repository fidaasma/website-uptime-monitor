import { Router } from 'express'
import {
  handleDiagnoseIncident,
  handleGetIncidentDiagnoses,
} from '../diagnoses/diagnoses.controller.js'
import {
  handleGetIncidentById,
  handleListIncidents,
} from './incidents.controller.js'

const router = Router()

router.get('/', handleListIncidents)
router.get('/:id', handleGetIncidentById)
router.post('/:id/diagnose', handleDiagnoseIncident)
router.get('/:id/diagnoses', handleGetIncidentDiagnoses)

export default router