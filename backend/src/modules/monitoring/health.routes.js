import { Router } from 'express'
import { getHealth, getReadiness } from './health.controller.js'

const router = Router()

router.get('/health', getHealth)
router.get('/health/ready', getReadiness)

export default router