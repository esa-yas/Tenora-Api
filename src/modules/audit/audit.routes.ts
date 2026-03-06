import { Router } from 'express';
import { auditController } from './audit.controller';
import { authMiddleware } from '../../middlewares/auth.middleware';
import { requireRole } from '../../middlewares/rbac.middleware';

const router = Router();

router.get(
  '/:orgId/audit',
  authMiddleware,
  requireRole('owner', 'admin'),
  (req, res, next) => auditController.query(req, res, next)
);

router.get(
  '/:orgId/audit/stats',
  authMiddleware,
  requireRole('owner', 'admin'),
  (req, res, next) => auditController.getStats(req, res, next)
);

router.get(
  '/:orgId/audit/:entryId',
  authMiddleware,
  requireRole('owner', 'admin'),
  (req, res, next) => auditController.getById(req, res, next)
);

router.post(
  '/:orgId/audit/export',
  authMiddleware,
  requireRole('owner'),
  (req, res, next) => auditController.exportEntries(req, res, next)
);

router.post(
  '/:orgId/audit/purge',
  authMiddleware,
  requireRole('owner'),
  (req, res, next) => auditController.purge(req, res, next)
);

export const auditRoutes = router;
