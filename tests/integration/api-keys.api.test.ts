import { describe, it, expect } from 'vitest';
import { createTestRequest } from '../helpers';

describe('API Keys API', () => {
  async function setupOrg(req: any) {
    const reg = await req.post('/api/auth/register').send({
      name: 'Key User', email: `k${Date.now()}@t.com`, password: 'password123',
    });
    const token = reg.body.data.tokens.accessToken;
    const orgRes = await req.post('/api/orgs').set('Authorization', `Bearer ${token}`)
      .send({ name: 'Key Org' });
    return { token, orgId: orgRes.body.data.id };
  }

  describe('POST /api/orgs/:orgId/api-keys', () => {
    it('should create an API key', async () => {
      const req = createTestRequest();
      const { token, orgId } = await setupOrg(req);
      const res = await req.post(`/api/orgs/${orgId}/api-keys`)
        .set('Authorization', `Bearer ${token}`)
        .send({ name: 'Test Key' });
      expect(res.status).toBe(201);
      expect(res.body.data.key).toMatch(/^tenora_/);
    });
  });

  describe('GET /api/orgs/:orgId/api-keys', () => {
    it('should list API keys', async () => {
      const req = createTestRequest();
      const { token, orgId } = await setupOrg(req);
      await req.post(`/api/orgs/${orgId}/api-keys`)
        .set('Authorization', `Bearer ${token}`)
        .send({ name: 'Key 1' });
      const res = await req.get(`/api/orgs/${orgId}/api-keys`)
        .set('Authorization', `Bearer ${token}`);
      expect(res.status).toBe(200);
      expect(res.body.data).toHaveLength(1);
    });
  });

  describe('DELETE /api/orgs/:orgId/api-keys/:keyId', () => {
    it('should revoke an API key', async () => {
      const req = createTestRequest();
      const { token, orgId } = await setupOrg(req);
      const createRes = await req.post(`/api/orgs/${orgId}/api-keys`)
        .set('Authorization', `Bearer ${token}`)
        .send({ name: 'Revoke Key' });
      const keyId = createRes.body.data.id;
      const res = await req.delete(`/api/orgs/${orgId}/api-keys/${keyId}`)
        .set('Authorization', `Bearer ${token}`);
      expect(res.status).toBe(204);
    });
  });

  describe('API Key Authentication', () => {
    it('should authenticate via X-API-Key header', async () => {
      const req = createTestRequest();
      const { token, orgId } = await setupOrg(req);
      const keyRes = await req.post(`/api/orgs/${orgId}/api-keys`)
        .set('Authorization', `Bearer ${token}`)
        .send({ name: 'Auth Key' });
      const apiKey = keyRes.body.data.key;

      // Use API key to access org billing
      const res = await req.get(`/api/orgs/${orgId}/billing`)
        .set('X-API-Key', apiKey);
      expect(res.status).toBe(200);
    });

    it('should reject invalid API key', async () => {
      const req = createTestRequest();
      const { orgId } = await setupOrg(req);
      const res = await req.get(`/api/orgs/${orgId}/billing`)
        .set('X-API-Key', 'tenora_invalid');
      expect(res.status).toBe(401);
    });
  });
});
