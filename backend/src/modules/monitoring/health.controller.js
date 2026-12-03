import { checkDatabaseConnection } from './health.repository.js'

export function getHealth(req, res) {
  res.status(200).json({
    status: 'ok',
    message: 'Backend is running',
  })
}

export async function getReadiness(req, res) {
  try {
    await checkDatabaseConnection()
    res.status(200).json({
      status: 'ok',
      database: 'connected',
    })
  } catch (error) {
    console.error('Database readiness check failed:', error.message)
    res.status(503).json({
      status: 'error',
      database: 'unavailable',
      message: 'Database is unavailable',
    })
  }
}