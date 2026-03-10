import { Router } from 'express';
import { Response, NextFunction } from 'express';
import { AuthenticatedRequest } from '../../middlewares/auth.middleware';
import { authMiddleware } from '../../middlewares/auth.middleware';
import { requireRole } from '../../middlewares/rbac.middleware';
import { invitationService } from './invitation.service';
import { sendSuccess, sendCreated, sendNoContent } from '../../utils/response';
import { ValidationError } from '../../utils/errors';
import { z } from 'zod';

const createSchema = z.object({
  email: z.string().email(),
  role: z.enum(['admin', 'member']),
});

const router = Router();

router.get('/:orgId/invitations', authMiddleware, requireRole('owner', 'admin'),
  (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try { sendSuccess(res, invitationService.listByOrg(req.params.orgId)); }
    catch (e) { next(e); }
  });

router.post('/:orgId/invitations', authMiddleware, requireRole('owner', 'admin'),
  (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const parsed = createSchema.safeParse(req.body);
      if (!parsed.success) throw new ValidationError(parsed.error.errors.map((e) => ({ field: e.path.join('.'), message: e.message })));
      sendCreated(res, invitationService.create(req.params.orgId, req.userId!, parsed.data));
    } catch (e) { next(e); }
  });

router.post('/:orgId/invitations/:invitationId/revoke', authMiddleware, requireRole('owner', 'admin'),
  (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try { sendSuccess(res, invitationService.revoke(req.params.orgId, req.params.invitationId)); }
    catch (e) { next(e); }
  });

router.post('/:orgId/invitations/:invitationId/resend', authMiddleware, requireRole('owner', 'admin'),
  (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try { sendSuccess(res, invitationService.resend(req.params.orgId, req.params.invitationId)); }
    catch (e) { next(e); }
  });

router.post('/invitations/accept', authMiddleware,
  (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try { sendSuccess(res, invitationService.accept(req.body.token, req.userId!)); }
    catch (e) { next(e); }
  });

router.post('/invitations/decline',
  (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try { sendSuccess(res, invitationService.decline(req.body.token)); }
    catch (e) { next(e); }
  });

export const invitationRoutes = router;
