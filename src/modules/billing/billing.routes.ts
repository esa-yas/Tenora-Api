import { Router } from 'express';
import { billingController } from './billing.controller';
import { authMiddleware } from '../../middlewares/auth.middleware';
import { requireRole, requireOrgMembership } from '../../middlewares/rbac.middleware';

const router = Router({ mergeParams: true });

router.get('/', authMiddleware, requireOrgMembership, (req, res, next) =>
  billingController.getBilling(req, res, next)
);
router.get('/usage', authMiddleware, requireOrgMembership, (req, res, next) =>
  billingController.getUsage(req, res, next)
);
router.put('/quota', authMiddleware, requireRole('owner'), (req, res, next) =>
  billingController.updateQuota(req, res, next)
);

export const billingRoutes = router;
