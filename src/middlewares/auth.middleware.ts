import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { config } from '../config';
import { db } from '../database/store';
import { UnauthorizedError } from '../utils/errors';

/**
 * Extended Request type with authenticated user info.
 */
export interface AuthenticatedRequest extends Request {
  userId?: string;
  userEmail?: string;
  orgId?: string; // Set when authenticated via API key
}

interface JwtPayload {
  userId: string;
  email: string;
}

/**
 * Middleware to authenticate requests via JWT Bearer token or X-API-Key header.
 */
export function authMiddleware(
  req: AuthenticatedRequest,
  _res: Response,
  next: NextFunction
): void {
  try {
    // Try API key first
    const apiKey = req.headers['x-api-key'] as string | undefined;
    if (apiKey) {
      const keyRecord = db.findApiKeyByKey(apiKey);
      if (!keyRecord) {
        throw new UnauthorizedError('Invalid API key');
      }

      // Update last used
      keyRecord.lastUsedAt = new Date();

      // Find the user who created this key to set userId
      req.userId = keyRecord.createdBy;
      req.orgId = keyRecord.orgId;
      return next();
    }

    // Try JWT Bearer token
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      throw new UnauthorizedError('No authentication provided');
    }

    const token = authHeader.substring(7);
    const decoded = jwt.verify(token, config.jwt.accessSecret) as JwtPayload;

    // Verify user still exists
    const user = db.users.get(decoded.userId);
    if (!user) {
      throw new UnauthorizedError('User not found');
    }

    req.userId = decoded.userId;
    req.userEmail = decoded.email;
    next();
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      next(error);
    } else if (error instanceof jwt.JsonWebTokenError) {
      next(new UnauthorizedError('Invalid token'));
    } else if (error instanceof jwt.TokenExpiredError) {
      next(new UnauthorizedError('Token expired'));
    } else {
      next(new UnauthorizedError('Authentication failed'));
    }
  }
}
