import { Router } from 'express'
import {
  handleCreateWebsite,
  handleDeleteWebsite,
  handleGetWebsiteById,
  handleListWebsites,
} from './websites.controller.js'
import { handleCheckWebsite } from '../monitoring/monitoring.controller.js'

const router = Router()

router.post('/', handleCreateWebsite)
router.get('/', handleListWebsites)
router.get('/:id', handleGetWebsiteById)
router.delete('/:id', handleDeleteWebsite)
router.post('/:id/check', handleCheckWebsite)

export default router