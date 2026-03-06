import { Response, NextFunction } from 'express';
import { AuthenticatedRequest } from '../../middlewares/auth.middleware';
import { auditService, AuditAction, ResourceType } from './audit.service';
import { sendSuccess } from '../../utils/response';
import { ValidationError, BadRequestError } from '../../utils/errors';
import { z } from 'zod';

const querySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  actorId: z.string().optional(),
  action: z.string().optional(),
  resourceType: z.string().optional(),
  resourceId: z.string().optional(),
  startDate: z.string().datetime().optional(),
  endDate: z.string().datetime().optional(),
});

const exportSchema = z.object({
  startDate: z.string().datetime(),
  endDate: z.string().datetime(),
});

const purgeSchema = z.object({
  retentionDays: z.number().int().min(1).max(3650),
});

export class AuditController {
  query(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
    try {
      const parsed = querySchema.safeParse(req.query);
      if (!parsed.success) {
        throw new ValidationError(
          parsed.error.errors.map((e) => ({
            field: e.path.join('.'),
            message: e.message,
          }))
        );
      }

      const result = auditService.query({
        orgId: req.params.orgId,
        page: parsed.data.page,
        limit: parsed.data.limit,
        actorId: parsed.data.actorId,
        action: parsed.data.action as AuditAction | undefined,
        resourceType: parsed.data.resourceType as ResourceType | undefined,
        resourceId: parsed.data.resourceId,
        startDate: parsed.data.startDate
          ? new Date(parsed.data.startDate)
          : undefined,
        endDate: parsed.data.endDate
          ? new Date(parsed.data.endDate)
          : undefined,
      });

      sendSuccess(res, result);
    } catch (error) {
      next(error);
    }
  }

  getStats(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
    try {
      const days = parseInt(req.query.days as string) || 30;
      if (days < 1 || days > 365) {
        throw new BadRequestError('Days must be between 1 and 365');
      }

      const stats = auditService.getStats(req.params.orgId, days);
      sendSuccess(res, stats);
    } catch (error) {
      next(error);
    }
  }

  getById(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
    try {
      const entry = auditService.getById(
        req.params.orgId,
        req.params.entryId
      );
      sendSuccess(res, entry);
    } catch (error) {
      next(error);
    }
  }

  exportEntries(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction
  ): void {
    try {
      const parsed = exportSchema.safeParse(req.body);
      if (!parsed.success) {
        throw new ValidationError(
          parsed.error.errors.map((e) => ({
            field: e.path.join('.'),
            message: e.message,
          }))
        );
      }

      const entries = auditService.exportEntries(
        req.params.orgId,
        new Date(parsed.data.startDate),
        new Date(parsed.data.endDate)
      );

      auditService.log({
        orgId: req.params.orgId,
        actorId: req.userId!,
        action: 'export',
        resourceType: 'organization',
        resourceId: req.params.orgId,
        metadata: {
          startDate: parsed.data.startDate,
          endDate: parsed.data.endDate,
          entryCount: entries.length,
        },
      });

      sendSuccess(res, { entries, count: entries.length });
    } catch (error) {
      next(error);
    }
  }

  purge(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
    try {
      const parsed = purgeSchema.safeParse(req.body);
      if (!parsed.success) {
        throw new ValidationError(
          parsed.error.errors.map((e) => ({
            field: e.path.join('.'),
            message: e.message,
          }))
        );
      }

      const purged = auditService.purge(
        req.params.orgId,
        parsed.data.retentionDays
      );

      auditService.log({
        orgId: req.params.orgId,
        actorId: req.userId!,
        action: 'delete',
        resourceType: 'organization',
        resourceId: req.params.orgId,
        metadata: {
          retentionDays: parsed.data.retentionDays,
          entriesPurged: purged,
        },
      });

      sendSuccess(res, { purged });
    } catch (error) {
      next(error);
    }
  }
}

export const auditController = new AuditController();
