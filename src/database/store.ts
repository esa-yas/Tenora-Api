import {
  User,
  Organization,
  OrgMember,
  Task,
  BillingRecord,
  UsageEntry,
  ApiKey,
  RefreshToken,
} from './types';

/**
 * In-memory data store singleton.
 * Provides lightweight, dependency-free storage for all entities.
 */
class DataStore {
  public users: Map<string, User> = new Map();
  public organizations: Map<string, Organization> = new Map();
  public orgMembers: Map<string, OrgMember> = new Map();
  public tasks: Map<string, Task> = new Map();
  public billingRecords: Map<string, BillingRecord> = new Map();
  public usageEntries: Map<string, UsageEntry> = new Map();
  public apiKeys: Map<string, ApiKey> = new Map();
  public refreshTokens: Map<string, RefreshToken> = new Map();

  /**
   * Reset all data. Used between test runs for isolation.
   */
  reset(): void {
    this.users.clear();
    this.organizations.clear();
    this.orgMembers.clear();
    this.tasks.clear();
    this.billingRecords.clear();
    this.usageEntries.clear();
    this.apiKeys.clear();
    this.refreshTokens.clear();
  }

  // ─── User Helpers ───────────────────────────────────────

  findUserByEmail(email: string): User | undefined {
    for (const user of this.users.values()) {
      if (user.email === email) {
        return user;
      }
    }
    return undefined;
  }

  // ─── Org Member Helpers ─────────────────────────────────

  findOrgMember(orgId: string, userId: string): OrgMember | undefined {
    for (const member of this.orgMembers.values()) {
      if (member.orgId === orgId && member.userId === userId) {
        return member;
      }
    }
    return undefined;
  }

  getOrgMembers(orgId: string): OrgMember[] {
    const members: OrgMember[] = [];
    for (const member of this.orgMembers.values()) {
      if (member.orgId === orgId) {
        members.push(member);
      }
    }
    return members;
  }

  getUserOrgs(userId: string): string[] {
    const orgIds: string[] = [];
    for (const member of this.orgMembers.values()) {
      if (member.userId === userId) {
        orgIds.push(member.orgId);
      }
    }
    return orgIds;
  }

  // ─── Task Helpers ───────────────────────────────────────

  getOrgTasks(orgId: string): Task[] {
    const tasks: Task[] = [];
    for (const task of this.tasks.values()) {
      if (task.orgId === orgId) {
        tasks.push(task);
      }
    }
    return tasks;
  }

  // ─── Billing Helpers ────────────────────────────────────

  findBillingByOrg(orgId: string): BillingRecord | undefined {
    for (const record of this.billingRecords.values()) {
      if (record.orgId === orgId) {
        return record;
      }
    }
    return undefined;
  }

  getOrgUsage(orgId: string): UsageEntry[] {
    const entries: UsageEntry[] = [];
    for (const entry of this.usageEntries.values()) {
      if (entry.orgId === orgId) {
        entries.push(entry);
      }
    }
    return entries;
  }

  // ─── API Key Helpers ────────────────────────────────────

  findApiKeyByKey(key: string): ApiKey | undefined {
    for (const apiKey of this.apiKeys.values()) {
      if (apiKey.key === key && apiKey.isActive) {
        return apiKey;
      }
    }
    return undefined;
  }

  getOrgApiKeys(orgId: string): ApiKey[] {
    const keys: ApiKey[] = [];
    for (const apiKey of this.apiKeys.values()) {
      if (apiKey.orgId === orgId) {
        keys.push(apiKey);
      }
    }
    return keys;
  }

  // ─── Refresh Token Helpers ──────────────────────────────

  findRefreshToken(token: string): RefreshToken | undefined {
    for (const rt of this.refreshTokens.values()) {
      if (rt.token === token) {
        return rt;
      }
    }
    return undefined;
  }

  deleteUserRefreshTokens(userId: string): void {
    for (const [id, rt] of this.refreshTokens.entries()) {
      if (rt.userId === userId) {
        this.refreshTokens.delete(id);
      }
    }
  }
}

// Export singleton instance
export const db = new DataStore();
