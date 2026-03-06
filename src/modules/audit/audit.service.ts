import { v4 as uuidv4 } from 'uuid';
import { db } from '../../database/store';
import { NotFoundError, ForbiddenError, BadRequestError } from '../../utils/errors';

export interface AuditEntry {
  id: string;
  orgId: string;
  actorId: string;
  action: AuditAction;
  resourceType: ResourceType;
  resourceId: string;
  metadata: Record<string, unknown>;
  ipAddress: string | null;
  userAgent: string | null;
  timestamp: Date;
}

export type AuditAction =
  | 'create'
  | 'update'
  | 'delete'
  | 'grant_access'
  | 'revoke_access'
  | 'login'
  | 'logout'
  | 'invite'
  | 'join'
  | 'leave'
  | 'role_change'
  | 'quota_update'
  | 'key_generate'
  | 'key_revoke'
  | 'webhook_trigger'
  | 'export'
  | 'bulk_operation';

export type ResourceType =
  | 'organization'
  | 'member'
  | 'task'
  | 'billing'
  | 'api_key'
  | 'webhook'
  | 'invitation'
  | 'notification'
  | 'report';

export interface AuditQueryOptions {
  orgId: string;
  actorId?: string;
  action?: AuditAction;
  resourceType?: ResourceType;
  resourceId?: string;
  startDate?: Date;
  endDate?: Date;
  page: number;
  limit: number;
}

export interface AuditStats {
  totalEntries: number;
  actionBreakdown: Record<string, number>;
  topActors: Array<{ actorId: string; count: number }>;
  recentActivity: AuditEntry[];
}

/**
 * Audit logging service for tracking all organization actions.
 * Provides immutable, queryable audit trail for compliance and debugging.
 */
export class AuditService {
  private entries: Map<string, AuditEntry> = new Map();

  /**
   * Record an audit entry for an organization action.
   */
  log(params: {
    orgId: string;
    actorId: string;
    action: AuditAction;
    resourceType: ResourceType;
    resourceId: string;
    metadata?: Record<string, unknown>;
    ipAddress?: string | null;
    userAgent?: string | null;
  }): AuditEntry {
    const entry: AuditEntry = {
      id: uuidv4(),
      orgId: params.orgId,
      actorId: params.actorId,
      action: params.action,
      resourceType: params.resourceType,
      resourceId: params.resourceId,
      metadata: params.metadata || {},
      ipAddress: params.ipAddress || null,
      userAgent: params.userAgent || null,
      timestamp: new Date(),
    };

    this.entries.set(entry.id, entry);
    return entry;
  }

  /**
   * Query audit entries with filtering and pagination.
   */
  query(options: AuditQueryOptions): {
    entries: AuditEntry[];
    total: number;
    page: number;
    totalPages: number;
  } {
    let filtered = Array.from(this.entries.values())
      .filter((e) => e.orgId === options.orgId);

    if (options.actorId) {
      filtered = filtered.filter((e) => e.actorId === options.actorId);
    }

    if (options.action) {
      filtered = filtered.filter((e) => e.action === options.action);
    }

    if (options.resourceType) {
      filtered = filtered.filter((e) => e.resourceType === options.resourceType);
    }

    if (options.resourceId) {
      filtered = filtered.filter((e) => e.resourceId === options.resourceId);
    }

    if (options.startDate) {
      filtered = filtered.filter(
        (e) => e.timestamp >= options.startDate!
      );
    }

    if (options.endDate) {
      filtered = filtered.filter(
        (e) => e.timestamp <= options.endDate!
      );
    }

    // Sort by timestamp descending (newest first)
    filtered.sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime());

    const total = filtered.length;
    const totalPages = Math.ceil(total / options.limit);
    const start = (options.page - 1) * options.limit;
    const entries = filtered.slice(start, start + options.limit);

    return { entries, total, page: options.page, totalPages };
  }

  /**
   * Get aggregate statistics for an organization's audit trail.
   */
  getStats(orgId: string, days: number = 30): AuditStats {
    const cutoff = new Date();
    cutoff.setDate(cutoff.getDate() - days);

    const orgEntries = Array.from(this.entries.values())
      .filter((e) => e.orgId === orgId && e.timestamp >= cutoff);

    // Action breakdown
    const actionBreakdown: Record<string, number> = {};
    for (const entry of orgEntries) {
      actionBreakdown[entry.action] = (actionBreakdown[entry.action] || 0) + 1;
    }

    // Top actors
    const actorCounts: Record<string, number> = {};
    for (const entry of orgEntries) {
      actorCounts[entry.actorId] = (actorCounts[entry.actorId] || 0) + 1;
    }
    const topActors = Object.entries(actorCounts)
      .map(([actorId, count]) => ({ actorId, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 10);

    // Recent activity (last 20)
    const recentActivity = orgEntries
      .sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime())
      .slice(0, 20);

    return {
      totalEntries: orgEntries.length,
      actionBreakdown,
      topActors,
      recentActivity,
    };
  }

  /**
   * Get a single audit entry by ID.
   */
  getById(orgId: string, entryId: string): AuditEntry {
    const entry = this.entries.get(entryId);
    if (!entry || entry.orgId !== orgId) {
      throw new NotFoundError('Audit entry not found');
    }
    return entry;
  }

  /**
   * Export audit entries for compliance reporting.
   * Returns entries in a flat format suitable for CSV export.
   */
  exportEntries(
    orgId: string,
    startDate: Date,
    endDate: Date
  ): Array<Record<string, string>> {
    const entries = Array.from(this.entries.values())
      .filter(
        (e) =>
          e.orgId === orgId &&
          e.timestamp >= startDate &&
          e.timestamp <= endDate
      )
      .sort((a, b) => a.timestamp.getTime() - b.timestamp.getTime());

    return entries.map((e) => ({
      id: e.id,
      timestamp: e.timestamp.toISOString(),
      actor: e.actorId,
      action: e.action,
      resourceType: e.resourceType,
      resourceId: e.resourceId,
      metadata: JSON.stringify(e.metadata),
      ipAddress: e.ipAddress || '',
      userAgent: e.userAgent || '',
    }));
  }

  /**
   * Purge audit entries older than retention period.
   * Returns number of entries purged.
   */
  purge(orgId: string, retentionDays: number): number {
    const cutoff = new Date();
    cutoff.setDate(cutoff.getDate() - retentionDays);

    let purged = 0;
    for (const [id, entry] of this.entries) {
      if (entry.orgId === orgId && entry.timestamp < cutoff) {
        this.entries.delete(id);
        purged++;
      }
    }

    return purged;
  }

  /**
   * Get the total entry count for an organization.
   */
  getEntryCount(orgId: string): number {
    return Array.from(this.entries.values())
      .filter((e) => e.orgId === orgId).length;
  }

  /**
   * Clear all entries (used in testing).
   */
  clear(): void {
    this.entries.clear();
  }
}

export const auditService = new AuditService();
