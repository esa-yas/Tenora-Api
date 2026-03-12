import express from 'express';
import { authRoutes } from './modules/auth/auth.routes';
import { usersRoutes } from './modules/users/users.routes';
import { orgRoutes } from './modules/organizations/org.routes';
import { tasksRoutes } from './modules/tasks/tasks.routes';
import { billingRoutes } from './modules/billing/billing.routes';
import { apiKeysRoutes } from './modules/api-keys/api-keys.routes';
import { auditRoutes } from './modules/audit/audit.routes';
import { webhookRoutes } from './modules/webhooks/webhook.routes';
import { invitationRoutes } from './modules/invitations/invitation.routes';
import { notificationRoutes } from './modules/notifications/notification.routes';
import { errorMiddleware } from './middlewares/error.middleware';
import { requestLogger } from './middlewares/request-logger.middleware';

/**
 * Create and configure the Express application.
 * Exported as a factory function so tests can create fresh instances.
 */
export function createApp(): express.Application {
  const app = express();

  // Body parsing
  app.use(express.json());
  app.use(express.urlencoded({ extended: true }));

  // Request logging (skip in test to reduce noise)
  if (process.env.NODE_ENV !== 'test') {
    app.use(requestLogger);
  }

  // Health check
  app.get('/api/health', (_req, res) => {
    res.json({
      success: true,
      data: {
        status: 'healthy',
        timestamp: new Date().toISOString(),
        version: '1.0.0',
        modules: [
          'auth', 'users', 'organizations', 'tasks',
          'billing', 'api-keys', 'audit', 'webhooks',
          'invitations', 'notifications',
        ],
      },
    });
  });

  // Route mounting — core modules
  app.use('/api/auth', authRoutes);
  app.use('/api/users', usersRoutes);
  app.use('/api/orgs', orgRoutes);
  app.use('/api/orgs/:orgId/tasks', tasksRoutes);
  app.use('/api/orgs/:orgId/billing', billingRoutes);
  app.use('/api/orgs/:orgId/api-keys', apiKeysRoutes);

  // Route mounting — extended modules
  app.use('/api/orgs', auditRoutes);
  app.use('/api/orgs', webhookRoutes);
  app.use('/api/orgs', invitationRoutes);
  app.use('/api', notificationRoutes);

  // 404 handler
  app.use((_req, res) => {
    res.status(404).json({
      success: false,
      message: 'Endpoint not found',
    });
  });

  // Global error handler (must be last)
  app.use(errorMiddleware);

  return app;
}
