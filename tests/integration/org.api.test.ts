import { describe, it, expect } from 'vitest';
import { createTestRequest } from '../helpers';

describe('Org API', () => {
  async function registerAndGetToken(req: any, email: string) {
    const res = await req.post('/api/auth/register').send({
      name: 'User', email, password: 'password123',
    });
    return res.body.data.tokens.accessToken;
  }

  describe('POST /api/orgs', () => {
    it('should create an organization', async () => {
      const req = createTestRequest();
      const token = await registerAndGetToken(req, 'org1@t.com');
      const res = await req.post('/api/orgs').set('Authorization', `Bearer ${token}`)
        .send({ name: 'My Org', description: 'Test' });
      expect(res.status).toBe(201);
      expect(res.body.data.name).toBe('My Org');
    });

    it('should reject unauthenticated', async () => {
      const req = createTestRequest();
      const res = await req.post('/api/orgs').send({ name: 'X' });
      expect(res.status).toBe(401);
    });
  });

  describe('GET /api/orgs', () => {
    it('should list user orgs', async () => {
      const req = createTestRequest();
      const token = await registerAndGetToken(req, 'org2@t.com');
      await req.post('/api/orgs').set('Authorization', `Bearer ${token}`)
        .send({ name: 'Org A' });
      const res = await req.get('/api/orgs').set('Authorization', `Bearer ${token}`);
      expect(res.status).toBe(200);
      expect(res.body.data).toHaveLength(1);
    });
  });

  describe('GET /api/orgs/:orgId', () => {
    it('should get org details for member', async () => {
      const req = createTestRequest();
      const token = await registerAndGetToken(req, 'org3@t.com');
      const createRes = await req.post('/api/orgs').set('Authorization', `Bearer ${token}`)
        .send({ name: 'Detail Org' });
      const orgId = createRes.body.data.id;
      const res = await req.get(`/api/orgs/${orgId}`).set('Authorization', `Bearer ${token}`);
      expect(res.status).toBe(200);
      expect(res.body.data.name).toBe('Detail Org');
    });

    it('should reject non-member', async () => {
      const req = createTestRequest();
      const t1 = await registerAndGetToken(req, 'org4a@t.com');
      const t2 = await registerAndGetToken(req, 'org4b@t.com');
      const createRes = await req.post('/api/orgs').set('Authorization', `Bearer ${t1}`)
        .send({ name: 'Private Org' });
      const res = await req.get(`/api/orgs/${createRes.body.data.id}`)
        .set('Authorization', `Bearer ${t2}`);
      expect(res.status).toBe(403);
    });
  });

  describe('PUT /api/orgs/:orgId', () => {
    it('should update org as owner', async () => {
      const req = createTestRequest();
      const token = await registerAndGetToken(req, 'org5@t.com');
      const createRes = await req.post('/api/orgs').set('Authorization', `Bearer ${token}`)
        .send({ name: 'Old Name' });
      const res = await req.put(`/api/orgs/${createRes.body.data.id}`)
        .set('Authorization', `Bearer ${token}`)
        .send({ name: 'New Name' });
      expect(res.status).toBe(200);
      expect(res.body.data.name).toBe('New Name');
    });
  });

  describe('DELETE /api/orgs/:orgId', () => {
    it('should delete org as owner', async () => {
      const req = createTestRequest();
      const token = await registerAndGetToken(req, 'org6@t.com');
      const createRes = await req.post('/api/orgs').set('Authorization', `Bearer ${token}`)
        .send({ name: 'Delete Me' });
      const res = await req.delete(`/api/orgs/${createRes.body.data.id}`)
        .set('Authorization', `Bearer ${token}`);
      expect(res.status).toBe(204);
    });
  });

  describe('Member management', () => {
    it('should add and list members', async () => {
      const req = createTestRequest();
      const ownerToken = await registerAndGetToken(req, 'memown@t.com');
      await registerAndGetToken(req, 'memadd@t.com');
      const createRes = await req.post('/api/orgs').set('Authorization', `Bearer ${ownerToken}`)
        .send({ name: 'Member Org' });
      const orgId = createRes.body.data.id;

      await req.post(`/api/orgs/${orgId}/members`)
        .set('Authorization', `Bearer ${ownerToken}`)
        .send({ email: 'memadd@t.com', role: 'member' });

      const res = await req.get(`/api/orgs/${orgId}/members`)
        .set('Authorization', `Bearer ${ownerToken}`);
      expect(res.status).toBe(200);
      expect(res.body.data).toHaveLength(2);
    });
  });
});
