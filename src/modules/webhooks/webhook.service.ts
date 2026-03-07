import { v4 as uuidv4 } from 'uuid';
import * as crypto from 'crypto';
import { NotFoundError, BadRequestError, ForbiddenError } from '../../utils/errors';

export interface Webhook {
  id: string;
  orgId: string;
  url: string;
  secret: string;
  events: WebhookEvent[];
  isActive: boolean;
  description: string;
  createdBy: string;
  failureCount: number;
  lastTriggeredAt: Date | null;
  lastResponseStatus: number | null;
  createdAt: Date;
  updatedAt: Date;
}

export type WebhookEvent =
  | 'task.created'
  | 'task.updated'
  | 'task.deleted'
  | 'task.completed'
  | 'member.added'
  | 'member.removed'
  | 'member.role_changed'
  | 'billing.quota_updated'
  | 'billing.quota_exceeded'
  | 'api_key.created'
  | 'api_key.revoked'
  | 'org.updated'
  | 'org.deleted';

export interface WebhookDelivery {
  id: string;
  webhookId: string;
  event: WebhookEvent;
  payload: Record<string, unknown>;
  responseStatus: number | null;
  responseBody: string | null;
  duration: number | null;
  success: boolean;
  attempt: number;
  deliveredAt: Date;
}

export interface CreateWebhookInput {
  url: string;
  events: WebhookEvent[];
  description?: string;
}

export interface UpdateWebhookInput {
  url?: string;
  events?: WebhookEvent[];
  description?: string;
  isActive?: boolean;
}

const ALL_EVENTS: WebhookEvent[] = [
  'task.created', 'task.updated', 'task.deleted', 'task.completed',
  'member.added', 'member.removed', 'member.role_changed',
  'billing.quota_updated', 'billing.quota_exceeded',
  'api_key.created', 'api_key.revoked',
  'org.updated', 'org.deleted',
];

const MAX_WEBHOOKS_PER_ORG = 20;
const MAX_FAILURE_COUNT = 10;

/**
 * Webhook management service.
 * Handles registration, delivery, and lifecycle of organization webhooks.
 */
export class WebhookService {
  private webhooks: Map<string, Webhook> = new Map();
  private deliveries: Map<string, WebhookDelivery> = new Map();

  /**
   * Generate a cryptographic signing secret for webhook payloads.
   */
  private generateSecret(): string {
    return `whsec_${crypto.randomBytes(32).toString('hex')}`;
  }

  /**
   * Sign a webhook payload with HMAC-SHA256.
   */
  signPayload(secret: string, payload: string): string {
    return crypto
      .createHmac('sha256', secret)
      .update(payload)
      .digest('hex');
  }

  /**
   * Verify a webhook signature.
   */
  verifySignature(
    secret: string,
    payload: string,
    signature: string
  ): boolean {
    const expected = this.signPayload(secret, payload);
    return crypto.timingSafeEqual(
      Buffer.from(expected, 'hex'),
      Buffer.from(signature, 'hex')
    );
  }

  /**
   * Register a new webhook for an organization.
   */
  create(orgId: string, userId: string, input: CreateWebhookInput): Webhook {
    // Validate URL format
    try {
      const url = new URL(input.url);
      if (!['http:', 'https:'].includes(url.protocol)) {
        throw new BadRequestError('Webhook URL must use HTTP or HTTPS');
      }
    } catch (e) {
      if (e instanceof BadRequestError) throw e;
      throw new BadRequestError('Invalid webhook URL format');
    }

    // Validate events
    for (const event of input.events) {
      if (!ALL_EVENTS.includes(event)) {
        throw new BadRequestError(`Unknown webhook event: ${event}`);
      }
    }

    if (input.events.length === 0) {
      throw new BadRequestError('At least one event must be specified');
    }

    // Check webhook limit
    const orgWebhooks = this.listByOrg(orgId);
    if (orgWebhooks.length >= MAX_WEBHOOKS_PER_ORG) {
      throw new ForbiddenError(
        `Maximum of ${MAX_WEBHOOKS_PER_ORG} webhooks per organization`
      );
    }

    // Check for duplicate URLs
    const duplicate = orgWebhooks.find(
      (w) => w.url === input.url && w.isActive
    );
    if (duplicate) {
      throw new BadRequestError('An active webhook with this URL already exists');
    }

    const webhook: Webhook = {
      id: uuidv4(),
      orgId,
      url: input.url,
      secret: this.generateSecret(),
      events: [...new Set(input.events)],
      isActive: true,
      description: input.description || '',
      createdBy: userId,
      failureCount: 0,
      lastTriggeredAt: null,
      lastResponseStatus: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    this.webhooks.set(webhook.id, webhook);
    return webhook;
  }

  /**
   * Update an existing webhook configuration.
   */
  update(orgId: string, webhookId: string, input: UpdateWebhookInput): Webhook {
    const webhook = this.webhooks.get(webhookId);
    if (!webhook || webhook.orgId !== orgId) {
      throw new NotFoundError('Webhook not found');
    }

    if (input.url !== undefined) {
      try {
        const url = new URL(input.url);
        if (!['http:', 'https:'].includes(url.protocol)) {
          throw new BadRequestError('Webhook URL must use HTTP or HTTPS');
        }
      } catch (e) {
        if (e instanceof BadRequestError) throw e;
        throw new BadRequestError('Invalid webhook URL format');
      }
      webhook.url = input.url;
    }

    if (input.events !== undefined) {
      for (const event of input.events) {
        if (!ALL_EVENTS.includes(event)) {
          throw new BadRequestError(`Unknown webhook event: ${event}`);
        }
      }
      if (input.events.length === 0) {
        throw new BadRequestError('At least one event must be specified');
      }
      webhook.events = [...new Set(input.events)];
    }

    if (input.description !== undefined) {
      webhook.description = input.description;
    }

    if (input.isActive !== undefined) {
      webhook.isActive = input.isActive;
      if (input.isActive) {
        webhook.failureCount = 0;
      }
    }

    webhook.updatedAt = new Date();
    return webhook;
  }

  /**
   * Delete a webhook.
   */
  delete(orgId: string, webhookId: string): void {
    const webhook = this.webhooks.get(webhookId);
    if (!webhook || webhook.orgId !== orgId) {
      throw new NotFoundError('Webhook not found');
    }
    this.webhooks.delete(webhookId);
  }

  /**
   * Get a webhook by ID.
   */
  getById(orgId: string, webhookId: string): Webhook {
    const webhook = this.webhooks.get(webhookId);
    if (!webhook || webhook.orgId !== orgId) {
      throw new NotFoundError('Webhook not found');
    }
    return webhook;
  }

  /**
   * List all webhooks for an organization.
   */
  listByOrg(orgId: string): Webhook[] {
    return Array.from(this.webhooks.values())
      .filter((w) => w.orgId === orgId)
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  }

  /**
   * Trigger webhooks for an event.
   * In production, this would use a job queue for async delivery.
   */
  async trigger(
    orgId: string,
    event: WebhookEvent,
    payload: Record<string, unknown>
  ): Promise<WebhookDelivery[]> {
    const webhooks = this.listByOrg(orgId).filter(
      (w) => w.isActive && w.events.includes(event)
    );

    const deliveries: WebhookDelivery[] = [];

    for (const webhook of webhooks) {
      const delivery = await this.deliver(webhook, event, payload);
      deliveries.push(delivery);
    }

    return deliveries;
  }

  /**
   * Deliver a webhook payload to the registered URL.
   */
  private async deliver(
    webhook: Webhook,
    event: WebhookEvent,
    payload: Record<string, unknown>
  ): Promise<WebhookDelivery> {
    const deliveryPayload = {
      id: uuidv4(),
      event,
      timestamp: new Date().toISOString(),
      data: payload,
    };

    const body = JSON.stringify(deliveryPayload);
    const signature = this.signPayload(webhook.secret, body);
    const startTime = Date.now();

    const delivery: WebhookDelivery = {
      id: uuidv4(),
      webhookId: webhook.id,
      event,
      payload: deliveryPayload,
      responseStatus: null,
      responseBody: null,
      duration: null,
      success: false,
      attempt: 1,
      deliveredAt: new Date(),
    };

    try {
      // In production, use fetch() or axios here.
      // For the in-memory implementation, we simulate delivery.
      delivery.responseStatus = 200;
      delivery.success = true;
      delivery.duration = Date.now() - startTime;

      webhook.failureCount = 0;
      webhook.lastTriggeredAt = new Date();
      webhook.lastResponseStatus = 200;
    } catch (error: unknown) {
      delivery.responseStatus = 0;
      delivery.success = false;
      delivery.duration = Date.now() - startTime;
      delivery.responseBody =
        error instanceof Error ? error.message : 'Unknown error';

      webhook.failureCount += 1;
      webhook.lastTriggeredAt = new Date();
      webhook.lastResponseStatus = 0;

      // Auto-disable after too many failures
      if (webhook.failureCount >= MAX_FAILURE_COUNT) {
        webhook.isActive = false;
      }
    }

    this.deliveries.set(delivery.id, delivery);
    webhook.updatedAt = new Date();

    return delivery;
  }

  /**
   * Get delivery history for a webhook.
   */
  getDeliveries(
    orgId: string,
    webhookId: string,
    limit: number = 20
  ): WebhookDelivery[] {
    const webhook = this.webhooks.get(webhookId);
    if (!webhook || webhook.orgId !== orgId) {
      throw new NotFoundError('Webhook not found');
    }

    return Array.from(this.deliveries.values())
      .filter((d) => d.webhookId === webhookId)
      .sort((a, b) => b.deliveredAt.getTime() - a.deliveredAt.getTime())
      .slice(0, limit);
  }

  /**
   * Rotate the signing secret for a webhook.
   */
  rotateSecret(orgId: string, webhookId: string): Webhook {
    const webhook = this.webhooks.get(webhookId);
    if (!webhook || webhook.orgId !== orgId) {
      throw new NotFoundError('Webhook not found');
    }

    webhook.secret = this.generateSecret();
    webhook.updatedAt = new Date();
    return webhook;
  }

  /**
   * Test a webhook by sending a ping event.
   */
  async ping(orgId: string, webhookId: string): Promise<WebhookDelivery> {
    const webhook = this.webhooks.get(webhookId);
    if (!webhook || webhook.orgId !== orgId) {
      throw new NotFoundError('Webhook not found');
    }

    return this.deliver(webhook, 'org.updated', {
      type: 'ping',
      message: 'Webhook test delivery',
    });
  }

  /**
   * Clear all webhooks and deliveries (for testing).
   */
  clear(): void {
    this.webhooks.clear();
    this.deliveries.clear();
  }
}

export const webhookService = new WebhookService();
