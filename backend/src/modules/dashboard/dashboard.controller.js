import { validateWebsiteId } from '../websites/websites.validation.js'
import {
  getDashboardSummary,
  getRecentIncidents,
  getWebsiteResponseTimeHistory,
} from './dashboard.service.js'
import {
  validateRecentLimit,
  validateTimeRange,
} from './dashboard.validation.js'

export function createDashboardController(deps = {}) {
  const getSummaryFn = deps.getDashboardSummary || getDashboardSummary
  const getHistoryFn =
    deps.getWebsiteResponseTimeHistory || getWebsiteResponseTimeHistory
  const getRecentFn = deps.getRecentIncidents || getRecentIncidents

  return {
    async handleGetDashboardSummary(req, res, next) {
      try {
        const { range } = validateTimeRange(req.query.range)
        const summary = await getSummaryFn({ range })
        res.status(200).json({
          status: 'ok',
          data: summary,
        })
      } catch (error) {
        next(error)
      }
    },

    async handleGetResponseTimeHistory(req, res, next) {
      try {
        const websiteId = validateWebsiteId(req.params.id)
        const timeRange = validateTimeRange(req.query.range)
        const history = await getHistoryFn(websiteId, timeRange)

        res.status(200).json({
          status: 'ok',
          data: history,
        })
      } catch (error) {
        next(error)
      }
    },

    async handleGetRecentIncidents(req, res, next) {
      try {
        const limit = validateRecentLimit(req.query.limit)
        const incidents = await getRecentFn(limit)

        res.status(200).json({
          status: 'ok',
          data: incidents,
        })
      } catch (error) {
        next(error)
      }
    },
  }
}

const defaultController = createDashboardController()

export const {
  handleGetDashboardSummary,
  handleGetResponseTimeHistory,
  handleGetRecentIncidents,
} = defaultController