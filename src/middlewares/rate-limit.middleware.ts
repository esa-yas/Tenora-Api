import { Request, Response, NextFunction } from 'express';
import { createLogger } from '../utils/logger';

const logger = createLogger('rate-limit');

interface RateLimitEntry {
  count: number;
  resetAt: Date;
}

interface RateLimitConfig {
  windowMs: number;
  maxRequests: number;
  keyGenerator?: (req: Request) => string;
  skipSuccessfulRequests?: boolean;
  message?: string;
}

const DEFAULT_CONFIG: RateLimitConfig = {
  windowMs: 60 * 1000, // 1 minute
  maxRequests: 100,
  message: 'Too many requests, please try again later',
};

/**
 * In-memory rate limiter middleware.
 * Supports per-IP and per-user rate limiting with sliding windows.
 */
export class RateLimiter {
  private entries: Map<string, RateLimitEntry> = new Map();
  private config: RateLimitConfig;
  private cleanupInterval: ReturnType<typeof setInterval> | null = null;

  constructor(config: Partial<RateLimitConfig> = {}) {
    this.config = { ...DEFAULT_CONFIG, ...config };
    this.startCleanup();
  }

  private startCleanup(): void {
    this.cleanupInterval = setInterval(() => {
      const now = new Date();
      for (const [key, entry] of this.entries) {
        if (entry.resetAt <= now) {
          this.entries.delete(key);
        }
      }
    }, this.config.windowMs);

    // Don't prevent process exit
    if (this.cleanupInterval.unref) {
      this.cleanupInterval.unref();
    }
  }

  private getKey(req: Request): string {
    if (this.config.keyGenerator) {
      return this.config.keyGenerator(req);
    }
    // Default: use IP + user ID if authenticated
    const ip = req.ip || req.socket.remoteAddress || 'unknown';
    const userId = (req as any).userId;
    return userId ? `user:${userId}` : `ip:${ip}`;
  }

  middleware(): (req: Request, res: Response, next: NextFunction) => void {
    return (req: Request, res: Response, next: NextFunction): void => {
      const key = this.getKey(req);
      const now = new Date();
      let entry = this.entries.get(key);

      if (!entry || entry.resetAt <= now) {
        entry = {
          count: 0,
          resetAt: new Date(now.getTime() + this.config.windowMs),
        };
        this.entries.set(key, entry);
      }

      entry.count++;

      // Set rate limit headers
      const remaining = Math.max(0, this.config.maxRequests - entry.count);
      res.setHeader('X-RateLimit-Limit', this.config.maxRequests);
      res.setHeader('X-RateLimit-Remaining', remaining);
      res.setHeader('X-RateLimit-Reset', Math.ceil(entry.resetAt.getTime() / 1000));

      if (entry.count > this.config.maxRequests) {
        logger.warn('Rate limit exceeded', { key, count: entry.count });
        const retryAfter = Math.ceil((entry.resetAt.getTime() - now.getTime()) / 1000);
        res.setHeader('Retry-After', retryAfter);
        res.status(429).json({
          status: 'error',
          message: this.config.message,
          retryAfter,
        });
        return;
      }

      next();
    };
  }

  /**
   * Get current rate limit status for a key.
   */
  getStatus(key: string): { count: number; remaining: number; resetAt: Date } | null {
    const entry = this.entries.get(key);
    if (!entry) return null;
    return {
      count: entry.count,
      remaining: Math.max(0, this.config.maxRequests - entry.count),
      resetAt: entry.resetAt,
    };
  }

  /**
   * Reset rate limit for a specific key.
   */
  reset(key: string): void {
    this.entries.delete(key);
  }

  /**
   * Stop the cleanup interval.
   */
  destroy(): void {
    if (this.cleanupInterval) {
      clearInterval(this.cleanupInterval);
      this.cleanupInterval = null;
    }
  }
}

/**
 * Create a rate limiter middleware with the given config.
 */
export function createRateLimiter(config: Partial<RateLimitConfig> = {}) {
  const limiter = new RateLimiter(config);
  return limiter.middleware();
}

// Pre-configured limiters for common use cases
export const apiRateLimiter = new RateLimiter({ windowMs: 60000, maxRequests: 100 });
export const authRateLimiter = new RateLimiter({ windowMs: 900000, maxRequests: 10, message: 'Too many auth attempts' });
