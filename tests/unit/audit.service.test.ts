import { describe, it, expect, beforeEach } from 'vitest';
import { AuditService } from '../../src/modules/audit/audit.service';

describe('AuditService', () => {
  let service: AuditService;

  beforeEach(() => {
    service = new AuditService();
  });

  describe('log', () => {
    it('should create an audit entry with all fields', () => {
      const entry = service.log({
        orgId: 'org-1', actorId: 'user-1', action: 'create',
        resourceType: 'task', resourceId: 'task-1',
        metadata: { title: 'Test Task' },
        ipAddress: '127.0.0.1', userAgent: 'TestAgent/1.0',
      });

      expect(entry.id).toBeDefined();
      expect(entry.orgId).toBe('org-1');
      expect(entry.actorId).toBe('user-1');
      expect(entry.action).toBe('create');
      expect(entry.resourceType).toBe('task');
      expect(entry.metadata).toEqual({ title: 'Test Task' });
      expect(entry.ipAddress).toBe('127.0.0.1');
    });

    it('should default metadata to empty object', () => {
      const entry = service.log({
        orgId: 'org-1', actorId: 'user-1', action: 'delete',
        resourceType: 'member', resourceId: 'mem-1',
      });
      expect(entry.metadata).toEqual({});
    });
  });

  describe('query', () => {
    beforeEach(() => {
      for (let i = 0; i < 25; i++) {
        service.log({
          orgId: i < 20 ? 'org-1' : 'org-2',
          actorId: i % 3 === 0 ? 'user-A' : 'user-B',
          action: i % 2 === 0 ? 'create' : 'update',
          resourceType: 'task', resourceId: `task-${i}`,
        });
      }
    });

    it('should paginate results', () => {
      const result = service.query({ orgId: 'org-1', page: 1, limit: 10 });
      expect(result.entries).toHaveLength(10);
      expect(result.total).toBe(20);
      expect(result.totalPages).toBe(2);
    });

    it('should filter by actorId', () => {
      const result = service.query({ orgId: 'org-1', actorId: 'user-A', page: 1, limit: 50 });
      expect(result.entries.every((e) => e.actorId === 'user-A')).toBe(true);
    });

    it('should filter by action', () => {
      const result = service.query({ orgId: 'org-1', action: 'create', page: 1, limit: 50 });
      expect(result.entries.every((e) => e.action === 'create')).toBe(true);
    });

    it('should scope to org', () => {
      const result = service.query({ orgId: 'org-2', page: 1, limit: 50 });
      expect(result.total).toBe(5);
    });
  });

  describe('getStats', () => {
    it('should return action breakdown', () => {
      service.log({ orgId: 'o1', actorId: 'u1', action: 'create', resourceType: 'task', resourceId: 't1' });
      service.log({ orgId: 'o1', actorId: 'u1', action: 'create', resourceType: 'task', resourceId: 't2' });
      service.log({ orgId: 'o1', actorId: 'u2', action: 'delete', resourceType: 'task', resourceId: 't1' });

      const stats = service.getStats('o1');
      expect(stats.totalEntries).toBe(3);
      expect(stats.actionBreakdown['create']).toBe(2);
      expect(stats.actionBreakdown['delete']).toBe(1);
      expect(stats.topActors[0].actorId).toBe('u1');
    });
  });

  describe('exportEntries', () => {
    it('should export entries within date range', () => {
      service.log({ orgId: 'o1', actorId: 'u1', action: 'create', resourceType: 'task', resourceId: 't1' });

      const start = new Date(Date.now() - 60000);
      const end = new Date(Date.now() + 60000);
      const exported = service.exportEntries('o1', start, end);

      expect(exported).toHaveLength(1);
      expect(exported[0].action).toBe('create');
    });
  });

  describe('purge', () => {
    it('should purge old entries', () => {
      const entry = service.log({ orgId: 'o1', actorId: 'u1', action: 'create', resourceType: 'task', resourceId: 't1' });
      // Manually backdate
      (entry as any).timestamp = new Date(Date.now() - 100 * 24 * 60 * 60 * 1000);

      const purged = service.purge('o1', 90);
      expect(purged).toBe(1);
      expect(service.getEntryCount('o1')).toBe(0);
    });
  });
});
