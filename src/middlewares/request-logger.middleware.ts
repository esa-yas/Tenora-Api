import { Request, Response, NextFunction } from 'express';
import { createLogger } from '../utils/logger';

const logger = createLogger('request');

/**
 * Request logging middleware.
 * Logs method, path, status code, and response time for every request.
 */
export function requestLogger(req: Request, res: Response, next: NextFunction): void {
  const startTime = Date.now();
  const { method, originalUrl } = req;

  // Log on response finish
  res.on('finish', () => {
    const duration = Date.now() - startTime;
    const { statusCode } = res;

    const logData = {
      method,
      path: originalUrl,
      status: statusCode,
      duration: `${duration}ms`,
      ip: req.ip || req.socket.remoteAddress,
      userAgent: req.get('user-agent')?.substring(0, 100),
    };

    if (statusCode >= 500) {
      logger.error(`${method} ${originalUrl} ${statusCode}`, undefined, logData);
    } else if (statusCode >= 400) {
      logger.warn(`${method} ${originalUrl} ${statusCode}`, logData);
    } else {
      logger.info(`${method} ${originalUrl} ${statusCode}`, logData);
    }
  });

  next();
}
