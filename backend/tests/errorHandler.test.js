import { AppError } from '../src/utils/appError.js'
export function redactSensitiveText(text) {
  if (typeof text !== 'string') return ''

  return text
    .replace(/(password|passwd|pwd|api[_-]?key|secret|token)\s*[:=]\s*[^\s,;]+/gi, '$1=[REDACTED]')
    .replace(/Bearer\s+[A-Za-z0-9\-._~+/]+=*/gi, 'Bearer [REDACTED]')
    .replace(/([a-zA-Z]+:\/\/[^:\s/]+:)[^@\s]+(@)/g, '$1[REDACTED]$2')
}

export function createErrorHandler(options = {}) {
  const logger = options.logger || console

  return function errorHandler(err, req, res, next) {
    if (res.headersSent) {
      return next(err)
    }

    const isProduction =
      (options.nodeEnv ?? process.env.NODE_ENV ?? 'development') === 'production'

    if (err.type === 'entity.parse.failed') {
      logger.error('[Error]', {
        method: req.method,
        path: req.originalUrl,
        statusCode: 400,
        message: 'Invalid JSON request body.',
      })

      return res.status(400).json({
        status: 'error',
        message: 'Invalid JSON request body.',
      })
    }

    const isOperational = err instanceof AppError
    const rawStatus = err.statusCode || err.status || 500
    const statusCode =
      isProduction && !isOperational ? 500 : rawStatus

    logger.error('[Error]', {
      method: req.method,
      path: req.originalUrl,
      statusCode,
      name: err.name || 'Error',
      code: err.code || undefined,
      message: redactSensitiveText(err.message || 'Unknown error'),
      stack: err.stack ? redactSensitiveText(err.stack) : undefined,
    })

    if (isProduction) {
      return res.status(statusCode).json({
        status: 'error',
        message: isOperational ? err.message : 'Internal server error',
      })
    }

    const devResponse = {
      status: 'error',
      message: err.message || 'Internal server error',
    }

    if (err.code) {
      devResponse.code = err.code
    }

    if (err.stack) {
      devResponse.stack = err.stack
    }

    return res.status(statusCode).json(devResponse)
  }
}

export const errorHandler = createErrorHandler()