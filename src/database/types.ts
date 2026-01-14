export interface User {
  id: string;
  email: string;
  name: string;
  passwordHash: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface Organization {
  id: string;
  name: string;
  description: string;
  createdAt: Date;
  updatedAt: Date;
}

export type MemberRole = 'owner' | 'admin' | 'member';

export interface OrgMember {
  id: string;
  orgId: string;
  userId: string;
  role: MemberRole;
  joinedAt: Date;
}

export type TaskStatus = 'todo' | 'in-progress' | 'done';

export interface Task {
  id: string;
  orgId: string;
  title: string;
  description: string;
  status: TaskStatus;
  assigneeId: string | null;
  createdBy: string;
  completedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface BillingRecord {
  id: string;
  orgId: string;
  quota: number;
  usedCalls: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface UsageEntry {
  id: string;
  orgId: string;
  endpoint: string;
  userId: string;
  timestamp: Date;
}

export interface ApiKey {
  id: string;
  orgId: string;
  key: string;
  name: string;
  createdBy: string;
  isActive: boolean;
  createdAt: Date;
  lastUsedAt: Date | null;
}

export interface RefreshToken {
  id: string;
  userId: string;
  token: string;
  expiresAt: Date;
  createdAt: Date;
}
