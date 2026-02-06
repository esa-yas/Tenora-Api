import { Router } from 'express';
import { usersController } from './users.controller';
import { authMiddleware } from '../../middlewares/auth.middleware';

const router = Router();

router.get('/:userId', authMiddleware, (req, res, next) =>
  usersController.getUser(req, res, next)
);

export const usersRoutes = router;
