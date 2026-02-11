import { Router } from 'express';
import { orgController } from './org.controller';
import { authMiddleware } from '../../middlewares/auth.middleware';
import { requireRole, requireOrgMembership } from '../../middlewares/rbac.middleware';

const router = Router();

// Org CRUD
router.post('/', authMiddleware, (req, res, next) => orgController.create(req, res, next));
router.get('/', authMiddleware, (req, res, next) => orgController.listUserOrgs(req, res, next));
router.get('/:orgId', authMiddleware, requireOrgMembership, (req, res, next) =>
  orgController.getById(req, res, next)
);
router.put('/:orgId', authMiddleware, requireRole('owner', 'admin'), (req, res, next) =>
  orgController.update(req, res, next)
);
router.delete('/:orgId', authMiddleware, requireRole('owner'), (req, res, next) =>
  orgController.delete(req, res, next)
);

// Member management
router.get('/:orgId/members', authMiddleware, requireOrgMembership, (req, res, next) =>
  orgController.listMembers(req, res, next)
);
router.post('/:orgId/members', authMiddleware, requireRole('owner', 'admin'), (req, res, next) =>
  orgController.addMember(req, res, next)
);
router.put(
  '/:orgId/members/:userId',
  authMiddleware,
  requireRole('owner'),
  (req, res, next) => orgController.updateMemberRole(req, res, next)
);
router.delete(
  '/:orgId/members/:userId',
  authMiddleware,
  requireOrgMembership,
  (req, res, next) => orgController.removeMember(req, res, next)
);

export const orgRoutes = router;
