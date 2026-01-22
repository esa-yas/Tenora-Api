import { Response, NextFunction } from 'express';
import { AuthenticatedRequest } from './auth.middleware';
import { db } from '../database/store';
import { ForbiddenError, NotFoundError } from '../utils/errors';
import { MemberRole } from '../database/types';

/**
 * Middleware factory for role-based access control.
 * Checks that the authenticated user has one of the required roles
 * within the organization specified by :orgId route param.
 *
 * @param requiredRoles - Array of roles that are allowed access
 */
export function requireRole(...requiredRoles: MemberRole[]) {
  return (req: AuthenticatedRequest, _res: Response, next: NextFunction): void => {
    try {
      const { orgId } = req.params;
      const userId = req.userId;

      if (!userId) {
        throw new ForbiddenError('Authentication required');
      }

      if (!orgId) {
        throw new ForbiddenError('Organization ID required');
      }

      // Check org exists
      const org = db.organizations.get(orgId);
      if (!org) {
        throw new NotFoundError('Organization not found');
      }

      // Check membership
      const membership = db.findOrgMember(orgId, userId);
      if (!membership) {
        throw new ForbiddenError('Not a member of this organization');
      }

      if (!requiredRoles.includes(membership.role)) {
        throw new ForbiddenError(
          `Requires one of the following roles: ${requiredRoles.join(', ')}`
        );
      }

      next();
    } catch (error) {
      next(error);
    }
  };
}

/**
 * Middleware to check that user is a member of the organization (any role).
 */
export function requireOrgMembership(
  req: AuthenticatedRequest,
  _res: Response,
  next: NextFunction
): void {
  try {
    const { orgId } = req.params;
    const userId = req.userId;

    if (!userId) {
      throw new ForbiddenError('Authentication required');
    }

    if (!orgId) {
      throw new ForbiddenError('Organization ID required');
    }

    const org = db.organizations.get(orgId);
    if (!org) {
      throw new NotFoundError('Organization not found');
    }

    const membership = db.findOrgMember(orgId, userId);
    if (!membership) {
      throw new ForbiddenError('Not a member of this organization');
    }

    next();
  } catch (error) {
    next(error);
  }
}
