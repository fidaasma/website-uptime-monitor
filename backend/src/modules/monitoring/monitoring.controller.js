import { validateWebsiteId } from '../websites/websites.validation.js'
import { checkWebsite } from './monitoring.service.js'

export async function handleCheckWebsite(req, res, next) {
  try {
    const websiteId = validateWebsiteId(req.params.id)
    const checkResult = await checkWebsite(websiteId)

    res.status(200).json({
      status: 'ok',
      data: checkResult,
    })
  } catch (error) {
    next(error)
  }
}