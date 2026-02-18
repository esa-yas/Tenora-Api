import { Response, NextFunction } from 'express';
import { AuthenticatedRequest } from '../../middlewares/auth.middleware';
import { tasksService } from './tasks.service';
import { createTaskSchema, updateTaskSchema } from './tasks.validation';
import { sendSuccess, sendCreated, sendNoContent } from '../../utils/response';
import { ValidationError } from '../../utils/errors';

export class TasksController {
  create(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
    try {
      const parsed = createTaskSchema.safeParse(req.body);
      if (!parsed.success) {
        throw new ValidationError(
          parsed.error.errors.map((e) => ({ field: e.path.join('.'), message: e.message }))
        );
      }
      const task = tasksService.create(req.params.orgId, req.userId!, parsed.data);
      sendCreated(res, task);
    } catch (error) {
      next(error);
    }
  }

  list(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
    try {
      const result = tasksService.list(req.params.orgId, req.query as Record<string, string>);
      sendSuccess(res, result);
    } catch (error) {
      next(error);
    }
  }

  getById(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
    try {
      const task = tasksService.getById(req.params.orgId, req.params.taskId);
      sendSuccess(res, task);
    } catch (error) {
      next(error);
    }
  }

  update(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
    try {
      const parsed = updateTaskSchema.safeParse(req.body);
      if (!parsed.success) {
        throw new ValidationError(
          parsed.error.errors.map((e) => ({ field: e.path.join('.'), message: e.message }))
        );
      }
      const task = tasksService.updateTask(req.params.orgId, req.params.taskId, parsed.data);
      sendSuccess(res, task);
    } catch (error) {
      next(error);
    }
  }

  delete(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
    try {
      tasksService.delete(req.params.orgId, req.params.taskId);
      sendNoContent(res);
    } catch (error) {
      next(error);
    }
  }
}

export const tasksController = new TasksController();
