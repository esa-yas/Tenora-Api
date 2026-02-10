import { v4 as uuidv4 } from 'uuid';
import { db } from '../../database/store';
import { Organization, OrgMember, MemberRole, BillingRecord } from '../../database/types';
import {
  BadRequestError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
} from '../../utils/errors';
import { config } from '../../config';
import { CreateOrgInput, UpdateOrgInput, AddMemberInput } from './org.validation';

export interface OrgWithRole {
  id: string;
  name: string;
  description: string;
  role: MemberRole;
  createdAt: Date;
}

export interface MemberInfo {
  id: string;
  userId: string;
  userName: string;
  userEmail: string;
  role: MemberRole;
  joinedAt: Date;
}

/**
 * Organization service.
 * Handles org CRUD, member management, and role-based access control.
 */
export class OrgService {
  /**
   * Create a new organization. The creator becomes the owner.
   * Also initializes a billing record with default quota.
   */
  create(userId: string, input: CreateOrgInput): Organization {
    const orgId = uuidv4();
    const now = new Date();

    const org: Organization = {
      id: orgId,
      name: input.name,
      description: input.description || '',
      createdAt: now,
      updatedAt: now,
    };

    db.organizations.set(orgId, org);

    // Add creator as owner
    const memberId = uuidv4();
    const member: OrgMember = {
      id: memberId,
      orgId,
      userId,
      role: 'owner',
      joinedAt: now,
    };
    db.orgMembers.set(memberId, member);

    // Initialize billing record
    const billingId = uuidv4();
    const billing: BillingRecord = {
      id: billingId,
      orgId,
      quota: config.billing.defaultQuota,
      usedCalls: 0,
      createdAt: now,
      updatedAt: now,
    };
    db.billingRecords.set(billingId, billing);

    return org;
  }

  /**
   * List all organizations the user belongs to.
   */
  listUserOrgs(userId: string): OrgWithRole[] {
    const orgIds = db.getUserOrgs(userId);
    const orgs: OrgWithRole[] = [];

    for (const orgId of orgIds) {
      const org = db.organizations.get(orgId);
      const membership = db.findOrgMember(orgId, userId);
      if (org && membership) {
        orgs.push({
          id: org.id,
          name: org.name,
          description: org.description,
          role: membership.role,
          createdAt: org.createdAt,
        });
      }
    }

    return orgs;
  }

  /**
   * Get organization details.
   */
  getById(orgId: string): Organization {
    const org = db.organizations.get(orgId);
    if (!org) {
      throw new NotFoundError('Organization not found');
    }
    return org;
  }

  /**
   * Update organization details. Requires admin or owner role.
   */
  update(orgId: string, input: UpdateOrgInput): Organization {
    const org = db.organizations.get(orgId);
    if (!org) {
      throw new NotFoundError('Organization not found');
    }

    if (input.name !== undefined) {
      org.name = input.name;
    }
    if (input.description !== undefined) {
      org.description = input.description;
    }
    org.updatedAt = new Date();

    return org;
  }

  /**
   * Delete an organization and all related data.
   */
  delete(orgId: string): void {
    const org = db.organizations.get(orgId);
    if (!org) {
      throw new NotFoundError('Organization not found');
    }

    // Remove all members
    for (const [id, member] of db.orgMembers.entries()) {
      if (member.orgId === orgId) {
        db.orgMembers.delete(id);
      }
    }

    // Remove all tasks
    for (const [id, task] of db.tasks.entries()) {
      if (task.orgId === orgId) {
        db.tasks.delete(id);
      }
    }

    // Remove billing records
    for (const [id, billing] of db.billingRecords.entries()) {
      if (billing.orgId === orgId) {
        db.billingRecords.delete(id);
      }
    }

    // Remove usage entries
    for (const [id, entry] of db.usageEntries.entries()) {
      if (entry.orgId === orgId) {
        db.usageEntries.delete(id);
      }
    }

    // Remove API keys
    for (const [id, key] of db.apiKeys.entries()) {
      if (key.orgId === orgId) {
        db.apiKeys.delete(id);
      }
    }

    db.organizations.delete(orgId);
  }

  /**
   * List organization members with their user info.
   */
  listMembers(orgId: string): MemberInfo[] {
    const org = db.organizations.get(orgId);
    if (!org) {
      throw new NotFoundError('Organization not found');
    }

    const members = db.getOrgMembers(orgId);
    return members.map((m) => {
      const user = db.users.get(m.userId);
      return {
        id: m.id,
        userId: m.userId,
        userName: user?.name || 'Unknown',
        userEmail: user?.email || 'Unknown',
        role: m.role,
        joinedAt: m.joinedAt,
      };
    });
  }

  /**
   * Add a member to the organization by email.
   */
  addMember(orgId: string, input: AddMemberInput): MemberInfo {
    const org = db.organizations.get(orgId);
    if (!org) {
      throw new NotFoundError('Organization not found');
    }

    // Find user by email
    const user = db.findUserByEmail(input.email);
    if (!user) {
      throw new NotFoundError('User not found with that email');
    }

    // Check if already a member
    const existing = db.findOrgMember(orgId, user.id);
    if (existing) {
      throw new ConflictError('User is already a member of this organization');
    }

    const memberId = uuidv4();
    const now = new Date();
    const member: OrgMember = {
      id: memberId,
      orgId,
      userId: user.id,
      role: input.role || 'member',
      joinedAt: now,
    };

    db.orgMembers.set(memberId, member);

    return {
      id: member.id,
      userId: user.id,
      userName: user.name,
      userEmail: user.email,
      role: member.role,
      joinedAt: member.joinedAt,
    };
  }

  /**
   * Update a member's role. Only owner can change roles.
   */
  updateMemberRole(orgId: string, targetUserId: string, newRole: MemberRole): MemberInfo {
    const membership = db.findOrgMember(orgId, targetUserId);
    if (!membership) {
      throw new NotFoundError('Member not found in organization');
    }

    // Cannot change owner's role
    if (membership.role === 'owner') {
      throw new ForbiddenError('Cannot change the owner\'s role');
    }

    // Cannot promote to owner
    if (newRole === 'owner') {
      throw new ForbiddenError('Cannot promote a member to owner');
    }

    membership.role = newRole;

    const user = db.users.get(targetUserId);
    return {
      id: membership.id,
      userId: targetUserId,
      userName: user?.name || 'Unknown',
      userEmail: user?.email || 'Unknown',
      role: membership.role,
      joinedAt: membership.joinedAt,
    };
  }

  /**
   * Remove a member from the organization.
   */
  removeMember(orgId: string, targetUserId: string, requestingUserId: string): void {
    const targetMembership = db.findOrgMember(orgId, targetUserId);
    if (!targetMembership) {
      throw new NotFoundError('Member not found in organization');
    }

    if (targetMembership.role === 'owner') {
      throw new ForbiddenError('Cannot remove the organization owner');
    }

    // Allow self-removal
    if (targetUserId === requestingUserId) {
      db.orgMembers.delete(targetMembership.id);
      return;
    }

    const requestingMembership = db.findOrgMember(orgId, requestingUserId);
    if (!requestingMembership) {
      throw new ForbiddenError('Not a member of this organization');
    }

    // Only check permissions when removing admin-level members
    if (targetMembership.role === 'admin') {
      if (requestingMembership.role !== 'owner' && requestingMembership.role !== 'admin') {
        throw new ForbiddenError('Insufficient permissions to remove this member');
      }
    }

    db.orgMembers.delete(targetMembership.id);
  }
}

export const orgService = new OrgService();
