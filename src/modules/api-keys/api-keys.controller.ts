import { Response, NextFunction } from 'express';
import { AuthenticatedRequest } from '../../middlewares/auth.middleware';
import { apiKeysService } from './api-keys.service';
import { sendSuccess, sendCreated, sendNoContent } from '../../utils/response';
import { BadRequestError } from '../../utils/errors';

export class ApiKeysController {
  create(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
    try {
      const { name } = req.body;
      if (!name || typeof name !== 'string') {
        throw new BadRequestError('API key name is required');
      }
      const result = apiKeysService.create(req.params.orgId, req.userId!, name);
      sendCreated(res, result);
    } catch (error) {
      next(error);
    }
  }

  list(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
    try {
      const keys = apiKeysService.list(req.params.orgId);
      sendSuccess(res, keys);
    } catch (error) {
      next(error);
    }
  }

  revoke(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
    try {
      apiKeysService.revoke(req.params.orgId, req.params.keyId);
      sendNoContent(res);
    } catch (error) {
      next(error);
    }
  }
}

export const apiKeysController = new ApiKeysController();
