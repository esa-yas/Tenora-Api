import { Request, Response, NextFunction } from 'express';
import { v4 as uuidv4 } from 'uuid';
import { AuthenticatedRequest } from './auth.middleware';
import { db } from '../database/store';
import { QuotaExceededError } from '../utils/errors';

/**
 * Middleware that tracks API usage and enforces billing quotas.
 * Applies to organization-scoped endpoints.
 */
export function quotaMiddleware(
  req: AuthenticatedRequest,
  _res: Response,
  next: NextFunction
): void {
  try {
    const { orgId } = req.params;
    if (!orgId) {
      return next();
    }

    const billing = db.findBillingByOrg(orgId);
    if (!billing) {
      return next();
    }

    // Check if quota exceeded
    if (billing.usedCalls >= billing.quota) {
      throw new QuotaExceededError(
        `API quota exceeded. Used: ${billing.usedCalls}, Quota: ${billing.quota}`
      );
    }

    // Record usage
    billing.usedCalls += 1;
    billing.updatedAt = new Date();

    // Log usage entry
    const userId = req.userId || 'unknown';
    db.usageEntries.set(uuidv4(), {
      id: uuidv4(),
      orgId,
      endpoint: `${req.method} ${req.path}`,
      userId,
      timestamp: new Date(),
    });

    next();
  } catch (error) {
    next(error);
  }
}
