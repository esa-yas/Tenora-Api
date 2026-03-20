import { describe, it, expect, beforeEach } from 'vitest';
import { WebhookService } from '../../src/modules/webhooks/webhook.service';

describe('WebhookService', () => {
  let service: WebhookService;
  const orgId = 'org-test';
  const userId = 'user-test';

  beforeEach(() => {
    service = new WebhookService();
  });

  describe('create', () => {
    it('should create a webhook with a secret', () => {
      const wh = service.create(orgId, userId, {
        url: 'https://example.com/hook',
        events: ['task.created', 'task.completed'],
        description: 'Test webhook',
      });

      expect(wh.id).toBeDefined();
      expect(wh.url).toBe('https://example.com/hook');
      expect(wh.secret).toMatch(/^whsec_/);
      expect(wh.events).toHaveLength(2);
      expect(wh.isActive).toBe(true);
      expect(wh.failureCount).toBe(0);
    });

    it('should reject invalid URL', () => {
      expect(() => service.create(orgId, userId, {
        url: 'not-a-url', events: ['task.created'],
      })).toThrow('Invalid webhook URL');
    });

    it('should reject empty events array', () => {
      expect(() => service.create(orgId, userId, {
        url: 'https://example.com/hook', events: [],
      })).toThrow('At least one event');
    });

    it('should reject unknown event type', () => {
      expect(() => service.create(orgId, userId, {
        url: 'https://example.com/hook', events: ['unknown.event' as any],
      })).toThrow('Unknown webhook event');
    });

    it('should reject duplicate active URL', () => {
      service.create(orgId, userId, { url: 'https://example.com/hook', events: ['task.created'] });
      expect(() => service.create(orgId, userId, {
        url: 'https://example.com/hook', events: ['task.updated'],
      })).toThrow('already exists');
    });

    it('should deduplicate events', () => {
      const wh = service.create(orgId, userId, {
        url: 'https://example.com/hook',
        events: ['task.created', 'task.created', 'task.completed'],
      });
      expect(wh.events).toHaveLength(2);
    });
  });

  describe('update', () => {
    it('should update webhook URL', () => {
      const wh = service.create(orgId, userId, { url: 'https://old.com/hook', events: ['task.created'] });
      const updated = service.update(orgId, wh.id, { url: 'https://new.com/hook' });
      expect(updated.url).toBe('https://new.com/hook');
    });

    it('should toggle active state', () => {
      const wh = service.create(orgId, userId, { url: 'https://example.com/hook', events: ['task.created'] });
      service.update(orgId, wh.id, { isActive: false });
      expect(service.getById(orgId, wh.id).isActive).toBe(false);
    });

    it('should throw for non-existent webhook', () => {
      expect(() => service.update(orgId, 'fake-id', { url: 'https://x.com' })).toThrow('not found');
    });
  });

  describe('delete', () => {
    it('should delete a webhook', () => {
      const wh = service.create(orgId, userId, { url: 'https://example.com/hook', events: ['task.created'] });
      service.delete(orgId, wh.id);
      expect(() => service.getById(orgId, wh.id)).toThrow('not found');
    });
  });

  describe('signPayload / verifySignature', () => {
    it('should create valid HMAC signatures', () => {
      const secret = 'test-secret';
      const payload = JSON.stringify({ event: 'test', data: {} });
      const sig = service.signPayload(secret, payload);
      expect(service.verifySignature(secret, payload, sig)).toBe(true);
    });

    it('should reject tampered payloads', () => {
      const secret = 'test-secret';
      const sig = service.signPayload(secret, '{"original": true}');
      expect(service.verifySignature(secret, '{"tampered": true}', sig)).toBe(false);
    });
  });

  describe('trigger', () => {
    it('should deliver to matching webhooks', async () => {
      service.create(orgId, userId, { url: 'https://a.com/hook', events: ['task.created'] });
      service.create(orgId, userId, { url: 'https://b.com/hook', events: ['task.completed'] });

      const deliveries = await service.trigger(orgId, 'task.created', { taskId: 't1' });
      expect(deliveries).toHaveLength(1);
      expect(deliveries[0].success).toBe(true);
    });

    it('should skip inactive webhooks', async () => {
      const wh = service.create(orgId, userId, { url: 'https://a.com/hook', events: ['task.created'] });
      service.update(orgId, wh.id, { isActive: false });

      const deliveries = await service.trigger(orgId, 'task.created', {});
      expect(deliveries).toHaveLength(0);
    });
  });

  describe('rotateSecret', () => {
    it('should generate a new secret', () => {
      const wh = service.create(orgId, userId, { url: 'https://example.com/hook', events: ['task.created'] });
      const oldSecret = wh.secret;
      service.rotateSecret(orgId, wh.id);
      expect(service.getById(orgId, wh.id).secret).not.toBe(oldSecret);
    });
  });

  describe('getDeliveries', () => {
    it('should return delivery history', async () => {
      service.create(orgId, userId, { url: 'https://a.com/hook', events: ['task.created'] });
      await service.trigger(orgId, 'task.created', { taskId: 't1' });
      await service.trigger(orgId, 'task.created', { taskId: 't2' });

      const deliveries = service.getDeliveries(orgId, service.listByOrg(orgId)[0].id);
      expect(deliveries).toHaveLength(2);
    });
  });
});
