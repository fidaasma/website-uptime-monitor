import express from 'express'
import cors from 'cors'
import { env } from './config/env.js'
import healthRoutes from './modules/monitoring/health.routes.js'
import websitesRoutes from './modules/websites/websites.routes.js'
import incidentsRoutes from './modules/incidents/incidents.routes.js'
import dashboardRoutes from './modules/dashboard/dashboard.routes.js'
import { notFoundHandler } from './middleware/notFound.js'
import { errorHandler } from './middleware/errorHandler.js'

const app = express()

app.use(
  cors({
    origin: env.corsOrigin,
  })
)
app.use(express.json())

app.use('/api', healthRoutes)
app.use('/api/websites', websitesRoutes)
app.use('/api/incidents', incidentsRoutes)
app.use('/api/dashboard', dashboardRoutes)

app.use(notFoundHandler)
app.use(errorHandler)

export default app