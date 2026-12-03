import 'dotenv/config'

export const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  port: Number(process.env.PORT) || 5000,
  corsOrigin: process.env.CORS_ORIGIN || 'http://localhost:5173',
  db: {
    host: process.env.DB_HOST || 'localhost',
    port: Number(process.env.DB_PORT) || 3306,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    name: process.env.DB_NAME,
    connectionLimit: Number(process.env.DB_CONNECTION_LIMIT) || 10,
  },
  monitor: {
    cronSchedule: process.env.MONITOR_CRON_SCHEDULE || '*/10 * * * * *',
    concurrency: Number(process.env.MONITOR_CONCURRENCY) || 5,
    incidentFailureThreshold:
      Number(process.env.INCIDENT_FAILURE_THRESHOLD) || 2,
  },
  groq: {
    apiKey: process.env.GROQ_API_KEY || '',
    model: process.env.GROQ_MODEL || 'openai/gpt-oss-20b',
    timeoutMs: Number(process.env.GROQ_TIMEOUT_MS) || 15000,
  },
}