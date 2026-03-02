import { Response, NextFunction } from 'express';
import { AuthenticatedRequest } from '../../middlewares/auth.middleware';
import { billingService } from './billing.service';
import { sendSuccess } from '../../utils/response';
import { BadRequestError } from '../../utils/errors';

export class BillingController {
  getBilling(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
    try {
      const info = billingService.getBillingInfo(req.params.orgId);
      sendSuccess(res, info);
    } catch (error) {
      next(error);
    }
  }

  getUsage(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
    try {
      const usage = billingService.getUsageHistory(req.params.orgId);
      sendSuccess(res, usage);
    } catch (error) {
      next(error);
    }
  }

  updateQuota(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
    try {
      const { quota } = req.body;
      if (quota === undefined || typeof quota !== 'number') {
        throw new BadRequestError('Quota must be a number');
      }
      const billing = billingService.updateQuota(req.params.orgId, quota);
      sendSuccess(res, billing);
    } catch (error) {
      next(error);
    }
  }
}

export const billingController = new BillingController();
