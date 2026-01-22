import { Request, Response, NextFunction } from 'express';
import { AppError, ValidationError } from '../utils/errors';
import { sendError } from '../utils/response';

/**
 * Global error handling middleware.
 * Catches all errors thrown in route handlers and formats them consistently.
 */
export function errorMiddleware(
  err: Error,
  _req: Request,
  res: Response,
  _next: NextFunction
): void {
  // Handle validation errors with field-level detail
  if (err instanceof ValidationError) {
    sendError(res, err.message, err.statusCode, err.errors);
    return;
  }

  // Handle known operational errors
  if (err instanceof AppError) {
    sendError(res, err.message, err.statusCode);
    return;
  }

  // Handle unexpected errors
  console.error('Unexpected error:', err);
  sendError(res, 'Internal server error', 500);
}
