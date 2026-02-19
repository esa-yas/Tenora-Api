import { Router } from 'express';
import { tasksController } from './tasks.controller';
import { authMiddleware } from '../../middlewares/auth.middleware';
import { requireRole, requireOrgMembership } from '../../middlewares/rbac.middleware';
import { quotaMiddleware } from '../../middlewares/quota.middleware';

const router = Router({ mergeParams: true });

// All task routes require org membership and quota tracking
router.use(authMiddleware, requireOrgMembership, quotaMiddleware);

router.post('/', (req, res, next) => tasksController.create(req, res, next));
router.get('/', (req, res, next) => tasksController.list(req, res, next));
router.get('/:taskId', (req, res, next) => tasksController.getById(req, res, next));
router.put('/:taskId', (req, res, next) => tasksController.update(req, res, next));
router.delete('/:taskId', requireRole('owner', 'admin'), (req, res, next) =>
  tasksController.delete(req, res, next)
);

export const tasksRoutes = router;
