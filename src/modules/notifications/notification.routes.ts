import { Router, Response, NextFunction } from 'express';
import { AuthenticatedRequest, authMiddleware } from '../../middlewares/auth.middleware';
import { notificationService } from './notification.service';
import { sendSuccess, sendNoContent } from '../../utils/response';

const router = Router();

router.get('/notifications', authMiddleware,
  (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const unreadOnly = req.query.unreadOnly === 'true';
      const limit = parseInt(req.query.limit as string) || 20;
      const offset = parseInt(req.query.offset as string) || 0;
      sendSuccess(res, notificationService.listByUser(req.userId!, { unreadOnly, limit, offset }));
    } catch (e) { next(e); }
  });

router.put('/notifications/:notificationId/read', authMiddleware,
  (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try { sendSuccess(res, notificationService.markAsRead(req.userId!, req.params.notificationId)); }
    catch (e) { next(e); }
  });

router.put('/notifications/read-all', authMiddleware,
  (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try { sendSuccess(res, { marked: notificationService.markAllAsRead(req.userId!) }); }
    catch (e) { next(e); }
  });

router.delete('/notifications/:notificationId', authMiddleware,
  (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try { notificationService.delete(req.userId!, req.params.notificationId); sendNoContent(res); }
    catch (e) { next(e); }
  });

router.get('/notifications/preferences', authMiddleware,
  (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try { sendSuccess(res, notificationService.getPreferences(req.userId!)); }
    catch (e) { next(e); }
  });

router.put('/notifications/preferences', authMiddleware,
  (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try { sendSuccess(res, notificationService.updatePreferences(req.userId!, req.body)); }
    catch (e) { next(e); }
  });

export const notificationRoutes = router;
