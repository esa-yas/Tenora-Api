import { v4 as uuidv4 } from 'uuid';
import { NotFoundError, BadRequestError } from '../../utils/errors';

export interface Notification {
  id: string;
  userId: string;
  orgId: string | null;
  type: NotificationType;
  title: string;
  message: string;
  data: Record<string, unknown>;
  isRead: boolean;
  readAt: Date | null;
  createdAt: Date;
}

export type NotificationType =
  | 'invitation_received'
  | 'invitation_accepted'
  | 'member_added'
  | 'member_removed'
  | 'task_assigned'
  | 'task_completed'
  | 'quota_warning'
  | 'quota_exceeded'
  | 'api_key_expiring'
  | 'webhook_failing'
  | 'system';

export interface NotificationPreferences {
  userId: string;
  email: boolean;
  inApp: boolean;
  mutedOrgIds: string[];
  mutedTypes: NotificationType[];
  updatedAt: Date;
}

export interface CreateNotificationInput {
  userId: string;
  orgId?: string;
  type: NotificationType;
  title: string;
  message: string;
  data?: Record<string, unknown>;
}

export class NotificationService {
  private notifications: Map<string, Notification> = new Map();
  private preferences: Map<string, NotificationPreferences> = new Map();

  create(input: CreateNotificationInput): Notification {
    // Check preferences
    const prefs = this.getPreferences(input.userId);
    if (prefs.mutedTypes.includes(input.type)) return this.createSilent(input);
    if (input.orgId && prefs.mutedOrgIds.includes(input.orgId)) return this.createSilent(input);

    const notification: Notification = {
      id: uuidv4(),
      userId: input.userId,
      orgId: input.orgId || null,
      type: input.type,
      title: input.title,
      message: input.message,
      data: input.data || {},
      isRead: false,
      readAt: null,
      createdAt: new Date(),
    };

    this.notifications.set(notification.id, notification);
    return notification;
  }

  private createSilent(input: CreateNotificationInput): Notification {
    const n: Notification = {
      id: uuidv4(), userId: input.userId, orgId: input.orgId || null,
      type: input.type, title: input.title, message: input.message,
      data: input.data || {}, isRead: true, readAt: new Date(), createdAt: new Date(),
    };
    this.notifications.set(n.id, n);
    return n;
  }

  listByUser(userId: string, opts: { unreadOnly?: boolean; limit?: number; offset?: number } = {}): {
    notifications: Notification[];
    total: number;
    unreadCount: number;
  } {
    let items = Array.from(this.notifications.values())
      .filter((n) => n.userId === userId);

    const unreadCount = items.filter((n) => !n.isRead).length;

    if (opts.unreadOnly) items = items.filter((n) => !n.isRead);

    items.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
    const total = items.length;
    const offset = opts.offset || 0;
    const limit = opts.limit || 20;

    return {
      notifications: items.slice(offset, offset + limit),
      total,
      unreadCount,
    };
  }

  markAsRead(userId: string, notificationId: string): Notification {
    const n = this.notifications.get(notificationId);
    if (!n || n.userId !== userId) throw new NotFoundError('Notification not found');
    n.isRead = true;
    n.readAt = new Date();
    return n;
  }

  markAllAsRead(userId: string): number {
    let count = 0;
    for (const [, n] of this.notifications) {
      if (n.userId === userId && !n.isRead) {
        n.isRead = true; n.readAt = new Date(); count++;
      }
    }
    return count;
  }

  delete(userId: string, notificationId: string): void {
    const n = this.notifications.get(notificationId);
    if (!n || n.userId !== userId) throw new NotFoundError('Notification not found');
    this.notifications.delete(notificationId);
  }

  getPreferences(userId: string): NotificationPreferences {
    let prefs = this.preferences.get(userId);
    if (!prefs) {
      prefs = { userId, email: true, inApp: true, mutedOrgIds: [], mutedTypes: [], updatedAt: new Date() };
      this.preferences.set(userId, prefs);
    }
    return prefs;
  }

  updatePreferences(userId: string, updates: Partial<Omit<NotificationPreferences, 'userId' | 'updatedAt'>>): NotificationPreferences {
    const prefs = this.getPreferences(userId);
    if (updates.email !== undefined) prefs.email = updates.email;
    if (updates.inApp !== undefined) prefs.inApp = updates.inApp;
    if (updates.mutedOrgIds !== undefined) prefs.mutedOrgIds = updates.mutedOrgIds;
    if (updates.mutedTypes !== undefined) prefs.mutedTypes = updates.mutedTypes;
    prefs.updatedAt = new Date();
    return prefs;
  }

  notifyOrgMembers(orgId: string, memberIds: string[], input: Omit<CreateNotificationInput, 'userId' | 'orgId'>): Notification[] {
    return memberIds.map((uid) => this.create({ ...input, userId: uid, orgId }));
  }

  clear(): void { this.notifications.clear(); this.preferences.clear(); }
}

export const notificationService = new NotificationService();
