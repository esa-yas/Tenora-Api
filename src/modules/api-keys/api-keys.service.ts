import { v4 as uuidv4 } from 'uuid';
import crypto from 'crypto';
import { db } from '../../database/store';
import { ApiKey } from '../../database/types';
import { NotFoundError, BadRequestError } from '../../utils/errors';

export interface ApiKeyInfo {
  id: string;
  name: string;
  keyPrefix: string;
  orgId: string;
  createdBy: string;
  isActive: boolean;
  createdAt: Date;
  lastUsedAt: Date | null;
}

export interface ApiKeyCreateResult {
  id: string;
  name: string;
  key: string; // Full key — only shown once at creation
  orgId: string;
  createdAt: Date;
}

/**
 * API Key service.
 * Generates, lists, and revokes organization-scoped API keys.
 */
export class ApiKeysService {
  /**
   * Generate a new API key for an organization.
   */
  create(orgId: string, userId: string, name: string): ApiKeyCreateResult {
    if (!name || name.trim().length === 0) {
      throw new BadRequestError('API key name is required');
    }

    const keyId = uuidv4();
    const rawKey = crypto.randomBytes(32).toString('hex');
    const key = `tenora_${rawKey}`;
    const now = new Date();

    const apiKey: ApiKey = {
      id: keyId,
      orgId,
      key,
      name: name.trim(),
      createdBy: userId,
      isActive: true,
      createdAt: now,
      lastUsedAt: null,
    };

    db.apiKeys.set(keyId, apiKey);

    return {
      id: keyId,
      name: apiKey.name,
      key, // Full key returned only at creation
      orgId,
      createdAt: now,
    };
  }

  /**
   * List all API keys for an organization.
   * Keys are masked — only prefix shown.
   */
  list(orgId: string): ApiKeyInfo[] {
    const keys = db.getOrgApiKeys(orgId);
    return keys.map((k) => ({
      id: k.id,
      name: k.name,
      keyPrefix: k.key.substring(0, 14) + '...',
      orgId: k.orgId,
      createdBy: k.createdBy,
      isActive: k.isActive,
      createdAt: k.createdAt,
      lastUsedAt: k.lastUsedAt,
    }));
  }

  /**
   * Revoke (deactivate) an API key.
   */
  revoke(orgId: string, keyId: string): void {
    const apiKey = db.apiKeys.get(keyId);
    if (!apiKey || apiKey.orgId !== orgId) {
      throw new NotFoundError('API key not found');
    }

    apiKey.isActive = false;
  }
}

export const apiKeysService = new ApiKeysService();
