import { describe, it, expect } from 'vitest';
import { createTestRequest } from '../helpers';

describe('Billing API', () => {
  async function setupOrg(req: any) {
    const reg = await req.post('/api/auth/register').send({
      name: 'Bill User', email: `b${Date.now()}@t.com`, password: 'password123',
    });
    const token = reg.body.data.tokens.accessToken;
    const orgRes = await req.post('/api/orgs').set('Authorization', `Bearer ${token}`)
      .send({ name: 'Bill Org' });
    return { token, orgId: orgRes.body.data.id };
  }

  describe('GET /api/orgs/:orgId/billing', () => {
    it('should return billing info', async () => {
      const req = createTestRequest();
      const { token, orgId } = await setupOrg(req);
      const res = await req.get(`/api/orgs/${orgId}/billing`)
        .set('Authorization', `Bearer ${token}`);
      expect(res.status).toBe(200);
      expect(res.body.data.quota).toBe(1000);
      expect(res.body.data.usedCalls).toBeGreaterThanOrEqual(0);
    });
  });

  describe('GET /api/orgs/:orgId/billing/usage', () => {
    it('should return usage history', async () => {
      const req = createTestRequest();
      const { token, orgId } = await setupOrg(req);
      const res = await req.get(`/api/orgs/${orgId}/billing/usage`)
        .set('Authorization', `Bearer ${token}`);
      expect(res.status).toBe(200);
      expect(res.body.data.entries).toBeDefined();
    });
  });

  describe('PUT /api/orgs/:orgId/billing/quota', () => {
    it('should update quota as owner', async () => {
      const req = createTestRequest();
      const { token, orgId } = await setupOrg(req);
      const res = await req.put(`/api/orgs/${orgId}/billing/quota`)
        .set('Authorization', `Bearer ${token}`)
        .send({ quota: 5000 });
      expect(res.status).toBe(200);
      expect(res.body.data.quota).toBe(5000);
    });

    it('should reject non-numeric quota', async () => {
      const req = createTestRequest();
      const { token, orgId } = await setupOrg(req);
      const res = await req.put(`/api/orgs/${orgId}/billing/quota`)
        .set('Authorization', `Bearer ${token}`)
        .send({ quota: 'abc' });
      expect(res.status).toBe(400);
    });
  });
});
