import { Response, NextFunction } from 'express';
import { AuthenticatedRequest } from '../../middlewares/auth.middleware';
import { orgService } from './org.service';
import {
  createOrgSchema,
  updateOrgSchema,
  addMemberSchema,
  updateMemberRoleSchema,
} from './org.validation';
import { sendSuccess, sendCreated, sendNoContent } from '../../utils/response';
import { ValidationError } from '../../utils/errors';

export class OrgController {
  create(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
    try {
      const parsed = createOrgSchema.safeParse(req.body);
      if (!parsed.success) {
        throw new ValidationError(
          parsed.error.errors.map((e) => ({ field: e.path.join('.'), message: e.message }))
        );
      }
      const org = orgService.create(req.userId!, parsed.data);
      sendCreated(res, org);
    } catch (error) {
      next(error);
    }
  }

  listUserOrgs(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
    try {
      const orgs = orgService.listUserOrgs(req.userId!);
      sendSuccess(res, orgs);
    } catch (error) {
      next(error);
    }
  }

  getById(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
    try {
      const org = orgService.getById(req.params.orgId);
      sendSuccess(res, org);
    } catch (error) {
      next(error);
    }
  }

  update(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
    try {
      const parsed = updateOrgSchema.safeParse(req.body);
      if (!parsed.success) {
        throw new ValidationError(
          parsed.error.errors.map((e) => ({ field: e.path.join('.'), message: e.message }))
        );
      }
      const org = orgService.update(req.params.orgId, parsed.data);
      sendSuccess(res, org);
    } catch (error) {
      next(error);
    }
  }

  delete(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
    try {
      orgService.delete(req.params.orgId);
      sendNoContent(res);
    } catch (error) {
      next(error);
    }
  }

  listMembers(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
    try {
      const members = orgService.listMembers(req.params.orgId);
      sendSuccess(res, members);
    } catch (error) {
      next(error);
    }
  }

  addMember(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
    try {
      const parsed = addMemberSchema.safeParse(req.body);
      if (!parsed.success) {
        throw new ValidationError(
          parsed.error.errors.map((e) => ({ field: e.path.join('.'), message: e.message }))
        );
      }
      const member = orgService.addMember(req.params.orgId, parsed.data);
      sendCreated(res, member);
    } catch (error) {
      next(error);
    }
  }

  updateMemberRole(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
    try {
      const parsed = updateMemberRoleSchema.safeParse(req.body);
      if (!parsed.success) {
        throw new ValidationError(
          parsed.error.errors.map((e) => ({ field: e.path.join('.'), message: e.message }))
        );
      }
      const member = orgService.updateMemberRole(
        req.params.orgId,
        req.params.userId,
        parsed.data.role
      );
      sendSuccess(res, member);
    } catch (error) {
      next(error);
    }
  }

  removeMember(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
    try {
      orgService.removeMember(req.params.orgId, req.params.userId, req.userId!);
      sendNoContent(res);
    } catch (error) {
      next(error);
    }
  }
}

export const orgController = new OrgController();
