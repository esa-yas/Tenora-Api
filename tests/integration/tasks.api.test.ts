import { describe, it, expect } from 'vitest';
import { createTestRequest } from '../helpers';

describe('Tasks API', () => {
  async function setupOrgWithToken(req: any) {
    const reg = await req.post('/api/auth/register').send({
      name: 'Task User', email: `tu${Date.now()}@t.com`, password: 'password123',
    });
    const token = reg.body.data.tokens.accessToken;
    const orgRes = await req.post('/api/orgs').set('Authorization', `Bearer ${token}`)
      .send({ name: 'Task Org' });
    return { token, orgId: orgRes.body.data.id };
  }

  describe('POST /api/orgs/:orgId/tasks', () => {
    it('should create a task', async () => {
      const req = createTestRequest();
      const { token, orgId } = await setupOrgWithToken(req);
      const res = await req.post(`/api/orgs/${orgId}/tasks`)
        .set('Authorization', `Bearer ${token}`)
        .send({ title: 'New Task', description: 'Desc' });
      expect(res.status).toBe(201);
      expect(res.body.data.title).toBe('New Task');
      expect(res.body.data.status).toBe('todo');
    });

    it('should reject empty title', async () => {
      const req = createTestRequest();
      const { token, orgId } = await setupOrgWithToken(req);
      const res = await req.post(`/api/orgs/${orgId}/tasks`)
        .set('Authorization', `Bearer ${token}`)
        .send({ title: '' });
      expect(res.status).toBe(422);
    });
  });

  describe('GET /api/orgs/:orgId/tasks', () => {
    it('should list tasks with pagination', async () => {
      const req = createTestRequest();
      const { token, orgId } = await setupOrgWithToken(req);
      for (let i = 0; i < 3; i++) {
        await req.post(`/api/orgs/${orgId}/tasks`)
          .set('Authorization', `Bearer ${token}`)
          .send({ title: `Task ${i}` });
      }
      const res = await req.get(`/api/orgs/${orgId}/tasks?page=1&limit=2`)
        .set('Authorization', `Bearer ${token}`);
      expect(res.status).toBe(200);
      expect(res.body.data.data).toHaveLength(2);
      expect(res.body.data.pagination.totalItems).toBe(3);
    });
  });

  describe('PUT /api/orgs/:orgId/tasks/:taskId', () => {
    it('should update task status', async () => {
      const req = createTestRequest();
      const { token, orgId } = await setupOrgWithToken(req);
      const createRes = await req.post(`/api/orgs/${orgId}/tasks`)
        .set('Authorization', `Bearer ${token}`)
        .send({ title: 'Status Task' });
      const taskId = createRes.body.data.id;
      const res = await req.put(`/api/orgs/${orgId}/tasks/${taskId}`)
        .set('Authorization', `Bearer ${token}`)
        .send({ status: 'done' });
      expect(res.status).toBe(200);
      expect(res.body.data.status).toBe('done');
    });
  });

  describe('DELETE /api/orgs/:orgId/tasks/:taskId', () => {
    it('should delete task as owner', async () => {
      const req = createTestRequest();
      const { token, orgId } = await setupOrgWithToken(req);
      const createRes = await req.post(`/api/orgs/${orgId}/tasks`)
        .set('Authorization', `Bearer ${token}`)
        .send({ title: 'Del Task' });
      const res = await req.delete(`/api/orgs/${orgId}/tasks/${createRes.body.data.id}`)
        .set('Authorization', `Bearer ${token}`);
      expect(res.status).toBe(204);
    });
  });
});
