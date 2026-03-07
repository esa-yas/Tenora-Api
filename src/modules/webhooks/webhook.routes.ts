import { Router } from 'express';
import { Response, NextFunction } from 'express';
import { AuthenticatedRequest } from '../../middlewares/auth.middleware';
import { authMiddleware } from '../../middlewares/auth.middleware';
import { requireRole } from '../../middlewares/rbac.middleware';
import { webhookService } from './webhook.service';
import { sendSuccess, sendCreated, sendNoContent } from '../../utils/response';
import { ValidationError } from '../../utils/errors';
import { z } from 'zod';

const createSchema = z.object({
  url: z.string().url(),
  events: z.array(z.string()).min(1),
  description: z.string().optional(),
});

const updateSchema = z.object({
  url: z.string().url().optional(),
  events: z.array(z.string()).min(1).optional(),
  description: z.string().optional(),
  isActive: z.boolean().optional(),
});

const router = Router();

router.get(
  '/:orgId/webhooks',
  authMiddleware,
  requireRole('owner', 'admin'),
  (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const webhooks = webhookService.listByOrg(req.params.orgId);
      // Mask secrets in list response
      const masked = webhooks.map((w) => ({
        ...w,
        secret: w.secret.substring(0, 10) + '...',
      }));
      sendSuccess(res, masked);
    } catch (error) {
      next(error);
    }
  }
);

router.post(
  '/:orgId/webhooks',
  authMiddleware,
  requireRole('owner', 'admin'),
  (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const parsed = createSchema.safeParse(req.body);
      if (!parsed.success) {
        throw new ValidationError(
          parsed.error.errors.map((e) => ({
            field: e.path.join('.'),
            message: e.message,
          }))
        );
      }
      const webhook = webhookService.create(
        req.params.orgId,
        req.userId!,
        parsed.data as any
      );
      sendCreated(res, webhook);
    } catch (error) {
      next(error);
    }
  }
);

router.get(
  '/:orgId/webhooks/:webhookId',
  authMiddleware,
  requireRole('owner', 'admin'),
  (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const webhook = webhookService.getById(
        req.params.orgId,
        req.params.webhookId
      );
      sendSuccess(res, webhook);
    } catch (error) {
      next(error);
    }
  }
);

router.put(
  '/:orgId/webhooks/:webhookId',
  authMiddleware,
  requireRole('owner', 'admin'),
  (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const parsed = updateSchema.safeParse(req.body);
      if (!parsed.success) {
        throw new ValidationError(
          parsed.error.errors.map((e) => ({
            field: e.path.join('.'),
            message: e.message,
          }))
        );
      }
      const webhook = webhookService.update(
        req.params.orgId,
        req.params.webhookId,
        parsed.data as any
      );
      sendSuccess(res, webhook);
    } catch (error) {
      next(error);
    }
  }
);

router.delete(
  '/:orgId/webhooks/:webhookId',
  authMiddleware,
  requireRole('owner', 'admin'),
  (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      webhookService.delete(req.params.orgId, req.params.webhookId);
      sendNoContent(res);
    } catch (error) {
      next(error);
    }
  }
);

router.get(
  '/:orgId/webhooks/:webhookId/deliveries',
  authMiddleware,
  requireRole('owner', 'admin'),
  (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const limit = parseInt(req.query.limit as string) || 20;
      const deliveries = webhookService.getDeliveries(
        req.params.orgId,
        req.params.webhookId,
        limit
      );
      sendSuccess(res, deliveries);
    } catch (error) {
      next(error);
    }
  }
);

router.post(
  '/:orgId/webhooks/:webhookId/rotate-secret',
  authMiddleware,
  requireRole('owner'),
  (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const webhook = webhookService.rotateSecret(
        req.params.orgId,
        req.params.webhookId
      );
      sendSuccess(res, webhook);
    } catch (error) {
      next(error);
    }
  }
);

router.post(
  '/:orgId/webhooks/:webhookId/ping',
  authMiddleware,
  requireRole('owner', 'admin'),
  async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const delivery = await webhookService.ping(
        req.params.orgId,
        req.params.webhookId
      );
      sendSuccess(res, delivery);
    } catch (error) {
      next(error);
    }
  }
);

export const webhookRoutes = router;
