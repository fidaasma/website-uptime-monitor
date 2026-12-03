import app from './app.js'
import { env } from './config/env.js'
import {
  startMonitoringScheduler,
  stopMonitoringScheduler,
} from './jobs/monitoring.job.js'

const server = app.listen(env.port, () => {
  console.log(
    `Server running in ${env.nodeEnv} mode on http://localhost:${env.port}`
  )
  startMonitoringScheduler()
})

function shutdown() {
  stopMonitoringScheduler()
  server.close(() => process.exit(0))
}

process.on('SIGINT', shutdown)
process.on('SIGTERM', shutdown)