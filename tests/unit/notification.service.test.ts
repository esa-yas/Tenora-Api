import { describe, it, expect, beforeEach } from 'vitest';
import { NotificationService } from '../../src/modules/notifications/notification.service';

describe('NotificationService', () => {
  let service: NotificationService;

  beforeEach(() => {
    service = new NotificationService();
  });

  describe('create', () => {
    it('should create an unread notification', () => {
      const n = service.create({
        userId: 'u1', orgId: 'o1', type: 'task_assigned',
        title: 'New task', message: 'You were assigned Task-1',
      });
      expect(n.isRead).toBe(false);
      expect(n.type).toBe('task_assigned');
    });

    it('should auto-read if type is muted', () => {
      service.updatePreferences('u1', { mutedTypes: ['task_assigned'] });
      const n = service.create({
        userId: 'u1', type: 'task_assigned', title: 'X', message: 'Y',
      });
      expect(n.isRead).toBe(true);
    });

    it('should auto-read if org is muted', () => {
      service.updatePreferences('u1', { mutedOrgIds: ['org-muted'] });
      const n = service.create({
        userId: 'u1', orgId: 'org-muted', type: 'task_completed', title: 'X', message: 'Y',
      });
      expect(n.isRead).toBe(true);
    });
  });

  describe('listByUser', () => {
    it('should return paginated notifications with unread count', () => {
      for (let i = 0; i < 5; i++) {
        service.create({ userId: 'u1', type: 'system', title: `N${i}`, message: 'M' });
      }
      service.create({ userId: 'u2', type: 'system', title: 'Other', message: 'M' });

      const result = service.listByUser('u1');
      expect(result.notifications).toHaveLength(5);
      expect(result.total).toBe(5);
      expect(result.unreadCount).toBe(5);
    });

    it('should filter unread only', () => {
      const n1 = service.create({ userId: 'u1', type: 'system', title: 'A', message: 'M' });
      service.create({ userId: 'u1', type: 'system', title: 'B', message: 'M' });
      service.markAsRead('u1', n1.id);

      const result = service.listByUser('u1', { unreadOnly: true });
      expect(result.notifications).toHaveLength(1);
    });
  });

  describe('markAsRead / markAllAsRead', () => {
    it('should mark single notification as read', () => {
      const n = service.create({ userId: 'u1', type: 'system', title: 'A', message: 'M' });
      service.markAsRead('u1', n.id);
      expect(service.listByUser('u1').unreadCount).toBe(0);
    });

    it('should mark all as read', () => {
      for (let i = 0; i < 3; i++) {
        service.create({ userId: 'u1', type: 'system', title: `N${i}`, message: 'M' });
      }
      const count = service.markAllAsRead('u1');
      expect(count).toBe(3);
      expect(service.listByUser('u1').unreadCount).toBe(0);
    });

    it('should throw for wrong user', () => {
      const n = service.create({ userId: 'u1', type: 'system', title: 'A', message: 'M' });
      expect(() => service.markAsRead('u2', n.id)).toThrow('not found');
    });
  });

  describe('delete', () => {
    it('should delete a notification', () => {
      const n = service.create({ userId: 'u1', type: 'system', title: 'A', message: 'M' });
      service.delete('u1', n.id);
      expect(service.listByUser('u1').total).toBe(0);
    });
  });

  describe('preferences', () => {
    it('should return default preferences', () => {
      const prefs = service.getPreferences('u1');
      expect(prefs.email).toBe(true);
      expect(prefs.inApp).toBe(true);
      expect(prefs.mutedOrgIds).toEqual([]);
    });

    it('should update preferences', () => {
      service.updatePreferences('u1', { email: false, mutedTypes: ['quota_warning'] });
      const prefs = service.getPreferences('u1');
      expect(prefs.email).toBe(false);
      expect(prefs.mutedTypes).toContain('quota_warning');
    });
  });

  describe('notifyOrgMembers', () => {
    it('should create notifications for multiple users', () => {
      const results = service.notifyOrgMembers('o1', ['u1', 'u2', 'u3'], {
        type: 'member_added', title: 'New member', message: 'Alice joined',
      });
      expect(results).toHaveLength(3);
      expect(service.listByUser('u1').total).toBe(1);
      expect(service.listByUser('u2').total).toBe(1);
    });
  });
});
