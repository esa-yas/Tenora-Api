import { Response, NextFunction } from 'express';
import { AuthenticatedRequest } from '../../middlewares/auth.middleware';
import { usersService } from './users.service';
import { sendSuccess } from '../../utils/response';

export class UsersController {
  getUser(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
    try {
      const user = usersService.getById(req.params.userId);
      sendSuccess(res, user);
    } catch (error) {
      next(error);
    }
  }
}

export const usersController = new UsersController();
