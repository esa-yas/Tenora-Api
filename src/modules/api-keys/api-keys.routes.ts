import { Router } from 'express';
import { apiKeysController } from './api-keys.controller';
import { authMiddleware } from '../../middlewares/auth.middleware';
import { requireRole, requireOrgMembership } from '../../middlewares/rbac.middleware';

const router = Router({ mergeParams: true });

router.post('/', authMiddleware, requireRole('owner', 'admin'), (req, res, next) =>
  apiKeysController.create(req, res, next)
);
router.get('/', authMiddleware, requireOrgMembership, (req, res, next) =>
  apiKeysController.list(req, res, next)
);
router.delete('/:keyId', authMiddleware, requireRole('owner', 'admin'), (req, res, next) =>
  apiKeysController.revoke(req, res, next)
);

export const apiKeysRoutes = router;
