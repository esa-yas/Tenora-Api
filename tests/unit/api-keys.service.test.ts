import { describe, it, expect } from 'vitest';
import { apiKeysService } from '../../src/modules/api-keys/api-keys.service';
import { createTestOrgWithOwner } from '../helpers';
import { db } from '../../src/database/store';

describe('ApiKeysService', () => {
  describe('create', () => {
    it('should create an API key with tenora_ prefix', async () => {
      const { user, org } = await createTestOrgWithOwner({ userEmail: 'ak1@t.com' });
      const result = apiKeysService.create(org.id, user.user.id, 'Test Key');
      expect(result.key).toMatch(/^tenora_/);
      expect(result.name).toBe('Test Key');
      expect(result.orgId).toBe(org.id);
    });

    it('should reject empty name', async () => {
      const { user, org } = await createTestOrgWithOwner({ userEmail: 'ak2@t.com' });
      expect(() => apiKeysService.create(org.id, user.user.id, '')).toThrow('API key name is required');
    });

    it('should reject whitespace-only name', async () => {
      const { user, org } = await createTestOrgWithOwner({ userEmail: 'ak3@t.com' });
      expect(() => apiKeysService.create(org.id, user.user.id, '   ')).toThrow('API key name is required');
    });
  });

  describe('list', () => {
    it('should list API keys with masked values', async () => {
      const { user, org } = await createTestOrgWithOwner({ userEmail: 'akl@t.com' });
      apiKeysService.create(org.id, user.user.id, 'Key 1');
      apiKeysService.create(org.id, user.user.id, 'Key 2');
      const keys = apiKeysService.list(org.id);
      expect(keys).toHaveLength(2);
      expect(keys[0].keyPrefix).toMatch(/^tenora_.*\.\.\.$/);
    });

    it('should return empty for org with no keys', async () => {
      const { org } = await createTestOrgWithOwner({ userEmail: 'akle@t.com' });
      expect(apiKeysService.list(org.id)).toHaveLength(0);
    });
  });

  describe('revoke', () => {
    it('should deactivate an API key', async () => {
      const { user, org } = await createTestOrgWithOwner({ userEmail: 'akr@t.com' });
      const created = apiKeysService.create(org.id, user.user.id, 'Revoke Me');
      apiKeysService.revoke(org.id, created.id);
      const key = db.apiKeys.get(created.id)!;
      expect(key.isActive).toBe(false);
    });

    it('should throw for non-existent key', async () => {
      const { org } = await createTestOrgWithOwner({ userEmail: 'akrn@t.com' });
      expect(() => apiKeysService.revoke(org.id, 'fake-id')).toThrow('API key not found');
    });

    it('should not find revoked key via findApiKeyByKey', async () => {
      const { user, org } = await createTestOrgWithOwner({ userEmail: 'akrf@t.com' });
      const created = apiKeysService.create(org.id, user.user.id, 'Revoke');
      apiKeysService.revoke(org.id, created.id);
      expect(db.findApiKeyByKey(created.key)).toBeUndefined();
    });
  });
});
