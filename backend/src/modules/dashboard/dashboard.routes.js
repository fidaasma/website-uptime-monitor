import { Router } from 'express'
import { createDashboardController } from './dashboard.controller.js'

export function createDashboardRoutes(deps = {}) {
  const router = Router()
  const controller = createDashboardController(deps)

  router.get('/summary', controller.handleGetDashboardSummary)
  router.get('/websites/:id/response-times', controller.handleGetResponseTimeHistory)
  router.get('/incidents/recent', controller.handleGetRecentIncidents)

  return router
}

export default createDashboardRoutes()