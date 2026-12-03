import { validateTimeRange } from '../dashboard/dashboard.validation.js'
import {
  createWebsite,
  getActiveWebsiteById,
  listActiveWebsites,
  removeWebsiteById,
} from './websites.service.js'
import {
  validateCreateWebsiteInput,
  validateWebsiteId,
} from './websites.validation.js'

export async function handleCreateWebsite(req, res, next) {
  try {
    const validatedData = validateCreateWebsiteInput(req.body)
    const createdWebsite = await createWebsite(validatedData)

    res.status(201).json({
      status: 'ok',
      data: createdWebsite,
    })
  } catch (error) {
    next(error)
  }
}

export async function handleListWebsites(req, res, next) {
  try {
    const { range } = validateTimeRange(req.query.range)
    const websites = await listActiveWebsites({ range })

    res.status(200).json({
      status: 'ok',
      data: websites,
    })
  } catch (error) {
    next(error)
  }
}

export async function handleGetWebsiteById(req, res, next) {
  try {
    const websiteId = validateWebsiteId(req.params.id)
    const website = await getActiveWebsiteById(websiteId)

    res.status(200).json({
      status: 'ok',
      data: website,
    })
  } catch (error) {
    next(error)
  }
}

export async function handleDeleteWebsite(req, res, next) {
  try {
    const websiteId = validateWebsiteId(req.params.id)
    await removeWebsiteById(websiteId)

    res.status(200).json({
      status: 'ok',
      message: 'Website deactivated successfully',
    })
  } catch (error) {
    next(error)
  }
}