import supertest from 'supertest';
import { createApp } from '../src/app';
import { authService } from '../src/modules/auth/auth.service';
import { orgService } from '../src/modules/organizations/org.service';

/**
 * Create a fresh Express app instance for testing.
 */
export function createTestApp() {
  return createApp();
}

/**
 * Create a test request instance.
 */
export function createTestRequest() {
  const app = createTestApp();
  return supertest(app);
}

/**
 * Register a test user and return their auth tokens + user info.
 */
export async function registerTestUser(overrides: {
  name?: string;
  email?: string;
  password?: string;
} = {}) {
  const result = await authService.register({
    name: overrides.name || 'Test User',
    email: overrides.email || `test-${Date.now()}@example.com`,
    password: overrides.password || 'password123',
  });
  return result;
}

/**
 * Register a user and create an organization, returning everything needed
 * for org-scoped tests.
 */
export async function createTestOrgWithOwner(overrides: {
  userName?: string;
  userEmail?: string;
  orgName?: string;
} = {}) {
  const user = await registerTestUser({
    name: overrides.userName || 'Org Owner',
    email: overrides.userEmail || `owner-${Date.now()}@example.com`,
  });

  const org = orgService.create(user.user.id, {
    name: overrides.orgName || 'Test Organization',
    description: 'A test organization',
  });

  return { user, org };
}

/**
 * Register a user and add them as a member to an existing organization.
 */
export async function addTestMember(orgId: string, role: 'admin' | 'member' = 'member') {
  const user = await registerTestUser({
    name: `${role} user`,
    email: `${role}-${Date.now()}-${Math.random().toString(36).slice(2)}@example.com`,
  });

  orgService.addMember(orgId, {
    email: user.user.email,
    role,
  });

  return user;
}
