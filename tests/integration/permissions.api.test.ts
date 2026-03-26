import { describe, it, expect } from 'vitest';
import { createTestRequest } from '../helpers';

describe('Permissions API', () => {
  async function setupOrgWithMembers(req: any) {
    // Create owner
    const ownerReg = await req.post('/api/auth/register').send({
      name: 'Owner', email: `own${Date.now()}@t.com`, password: 'password123',
    });
    const ownerToken = ownerReg.body.data.tokens.accessToken;

    // Create org
    const orgRes = await req.post('/api/orgs').set('Authorization', `Bearer ${ownerToken}`)
      .send({ name: 'Perm Org' });
    const orgId = orgRes.body.data.id;

    // Create admin
    const adminReg = await req.post('/api/auth/register').send({
      name: 'Admin', email: `adm${Date.now()}@t.com`, password: 'password123',
    });
    const adminToken = adminReg.body.data.tokens.accessToken;
    await req.post(`/api/orgs/${orgId}/members`).set('Authorization', `Bearer ${ownerToken}`)
      .send({ email: adminReg.body.data.user.email, role: 'admin' });

    // Create member
    const memberReg = await req.post('/api/auth/register').send({
      name: 'Member', email: `mem${Date.now()}@t.com`, password: 'password123',
    });
    const memberToken = memberReg.body.data.tokens.accessToken;
    await req.post(`/api/orgs/${orgId}/members`).set('Authorization', `Bearer ${ownerToken}`)
      .send({ email: memberReg.body.data.user.email, role: 'member' });

    return { orgId, ownerToken, adminToken, memberToken };
  }

  describe('Organization access control', () => {
    it('should allow owner to delete org', async () => {
      const req = createTestRequest();
      const { orgId, ownerToken } = await setupOrgWithMembers(req);
      const res = await req.delete(`/api/orgs/${orgId}`)
        .set('Authorization', `Bearer ${ownerToken}`);
      expect(res.status).toBe(204);
    });

    it('should deny admin from deleting org', async () => {
      const req = createTestRequest();
      const { orgId, adminToken } = await setupOrgWithMembers(req);
      const res = await req.delete(`/api/orgs/${orgId}`)
        .set('Authorization', `Bearer ${adminToken}`);
      expect(res.status).toBe(403);
    });

    it('should deny member from deleting org', async () => {
      const req = createTestRequest();
      const { orgId, memberToken } = await setupOrgWithMembers(req);
      const res = await req.delete(`/api/orgs/${orgId}`)
        .set('Authorization', `Bearer ${memberToken}`);
      expect(res.status).toBe(403);
    });

    it('should allow admin to update org', async () => {
      const req = createTestRequest();
      const { orgId, adminToken } = await setupOrgWithMembers(req);
      const res = await req.put(`/api/orgs/${orgId}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ name: 'Updated' });
      expect(res.status).toBe(200);
    });

    it('should deny member from updating org', async () => {
      const req = createTestRequest();
      const { orgId, memberToken } = await setupOrgWithMembers(req);
      const res = await req.put(`/api/orgs/${orgId}`)
        .set('Authorization', `Bearer ${memberToken}`)
        .send({ name: 'Hacked' });
      expect(res.status).toBe(403);
    });
  });

  describe('Task deletion access control', () => {
    it('should allow owner to delete task', async () => {
      const req = createTestRequest();
      const { orgId, ownerToken, memberToken } = await setupOrgWithMembers(req);
      const createRes = await req.post(`/api/orgs/${orgId}/tasks`)
        .set('Authorization', `Bearer ${memberToken}`)
        .send({ title: 'Member Task' });
      const res = await req.delete(`/api/orgs/${orgId}/tasks/${createRes.body.data.id}`)
        .set('Authorization', `Bearer ${ownerToken}`);
      expect(res.status).toBe(204);
    });

    it('should deny member from deleting task', async () => {
      const req = createTestRequest();
      const { orgId, memberToken } = await setupOrgWithMembers(req);
      const createRes = await req.post(`/api/orgs/${orgId}/tasks`)
        .set('Authorization', `Bearer ${memberToken}`)
        .send({ title: 'My Task' });
      const res = await req.delete(`/api/orgs/${orgId}/tasks/${createRes.body.data.id}`)
        .set('Authorization', `Bearer ${memberToken}`);
      expect(res.status).toBe(403);
    });
  });

  describe('API key management access control', () => {
    it('should allow admin to create API key', async () => {
      const req = createTestRequest();
      const { orgId, adminToken } = await setupOrgWithMembers(req);
      const res = await req.post(`/api/orgs/${orgId}/api-keys`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ name: 'Admin Key' });
      expect(res.status).toBe(201);
    });

    it('should deny member from creating API key', async () => {
      const req = createTestRequest();
      const { orgId, memberToken } = await setupOrgWithMembers(req);
      const res = await req.post(`/api/orgs/${orgId}/api-keys`)
        .set('Authorization', `Bearer ${memberToken}`)
        .send({ name: 'Member Key' });
      expect(res.status).toBe(403);
    });
  });

  describe('Quota enforcement', () => {
    it('should block requests when quota is exhausted', async () => {
      const req = createTestRequest();
      const { orgId, ownerToken } = await setupOrgWithMembers(req);

      // Set quota to 2
      await req.put(`/api/orgs/${orgId}/billing/quota`)
        .set('Authorization', `Bearer ${ownerToken}`)
        .send({ quota: 2 });

      // Make 2 requests (uses up quota)
      await req.get(`/api/orgs/${orgId}/tasks`)
        .set('Authorization', `Bearer ${ownerToken}`);
      await req.get(`/api/orgs/${orgId}/tasks`)
        .set('Authorization', `Bearer ${ownerToken}`);

      // Third request should fail
      const res = await req.get(`/api/orgs/${orgId}/tasks`)
        .set('Authorization', `Bearer ${ownerToken}`);
      expect(res.status).toBe(429);
    });
  });
});
