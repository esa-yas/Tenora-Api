import { describe, it, expect } from 'vitest';
import { tasksService } from '../../src/modules/tasks/tasks.service';
import { createTestOrgWithOwner, addTestMember } from '../helpers';
import { db } from '../../src/database/store';

describe('TasksService', () => {
  describe('create', () => {
    it('should create a task', async () => {
      const { user, org } = await createTestOrgWithOwner({ userEmail: 'tc@t.com' });
      const task = tasksService.create(org.id, user.user.id, { title: 'Test', description: 'Desc' });
      expect(task.title).toBe('Test');
      expect(task.status).toBe('todo');
      expect(task.assigneeId).toBeNull();
    });

    it('should assign to org member', async () => {
      const { user, org } = await createTestOrgWithOwner({ userEmail: 'tca@t.com' });
      const member = await addTestMember(org.id, 'member');
      const task = tasksService.create(org.id, user.user.id, { title: 'A', assigneeId: member.user.id });
      expect(task.assigneeId).toBe(member.user.id);
    });

    it('should reject non-member assignee', async () => {
      const { user, org } = await createTestOrgWithOwner({ userEmail: 'tcn@t.com' });
      expect(() => tasksService.create(org.id, user.user.id, { title: 'B', assigneeId: 'bad-id' }))
        .toThrow('Assignee is not a member');
    });
  });

  describe('list', () => {
    it('should paginate tasks', async () => {
      const { user, org } = await createTestOrgWithOwner({ userEmail: 'tl@t.com' });
      for (let i = 0; i < 5; i++) tasksService.create(org.id, user.user.id, { title: `T${i}` });
      const result = tasksService.list(org.id, { page: '1', limit: '3' });
      expect(result.data).toHaveLength(3);
      expect(result.pagination.totalItems).toBe(5);
    });

    it('should filter by status', async () => {
      const { user, org } = await createTestOrgWithOwner({ userEmail: 'tlf@t.com' });
      tasksService.create(org.id, user.user.id, { title: 'Todo' });
      const t2 = tasksService.create(org.id, user.user.id, { title: 'Done' });
      tasksService.updateTask(org.id, t2.id, { status: 'done' });
      const result = tasksService.list(org.id, { status: 'done' });
      expect(result.data).toHaveLength(1);
    });
  });

  describe('getById', () => {
    it('should get task', async () => {
      const { user, org } = await createTestOrgWithOwner({ userEmail: 'tg@t.com' });
      const task = tasksService.create(org.id, user.user.id, { title: 'Get' });
      expect(tasksService.getById(org.id, task.id).title).toBe('Get');
    });

    it('should throw for wrong org', async () => {
      const { user, org: o1 } = await createTestOrgWithOwner({ userEmail: 'tg1@t.com' });
      const { org: o2 } = await createTestOrgWithOwner({ userEmail: 'tg2@t.com' });
      const task = tasksService.create(o1.id, user.user.id, { title: 'X' });
      expect(() => tasksService.getById(o2.id, task.id)).toThrow('Task not found');
    });
  });

  describe('updateTask', () => {
    it('should update title and description', async () => {
      const { user, org } = await createTestOrgWithOwner({ userEmail: 'tu@t.com' });
      const task = tasksService.create(org.id, user.user.id, { title: 'Old' });
      const upd = tasksService.updateTask(org.id, task.id, { title: 'New', description: 'D' });
      expect(upd.title).toBe('New');
      expect(upd.description).toBe('D');
    });

    it('should set completedAt when done', async () => {
      const { user, org } = await createTestOrgWithOwner({ userEmail: 'tud@t.com' });
      const task = tasksService.create(org.id, user.user.id, { title: 'Done' });
      const upd = tasksService.updateTask(org.id, task.id, { status: 'done' });
      expect(upd.completedAt).toBeInstanceOf(Date);
    });

    it('should clear completedAt when reverting from done', async () => {
      const { user, org } = await createTestOrgWithOwner({ userEmail: 'tur@t.com' });
      const task = tasksService.create(org.id, user.user.id, { title: 'Rev' });
      tasksService.updateTask(org.id, task.id, { status: 'done' });
      const upd = tasksService.updateTask(org.id, task.id, { status: 'in-progress' });
      expect(upd.completedAt).toBeNull();
    });

    it('should set completedAt even when simultaneous assignee update fails', async () => {
      const { user, org } = await createTestOrgWithOwner({ userEmail: 'tub@t.com' });
      const task = tasksService.create(org.id, user.user.id, { title: 'Bug' });
      expect(task.completedAt).toBeNull();

      expect(() => tasksService.updateTask(org.id, task.id, {
        status: 'done', assigneeId: 'bad-user-id',
      })).toThrow('Assignee is not a member');

      const result = db.tasks.get(task.id)!;
      expect(result.completedAt).not.toBeNull();
      expect(result.status).toBe('todo');
    });
  });

  describe('delete', () => {
    it('should delete a task', async () => {
      const { user, org } = await createTestOrgWithOwner({ userEmail: 'td@t.com' });
      const task = tasksService.create(org.id, user.user.id, { title: 'Del' });
      tasksService.delete(org.id, task.id);
      expect(db.tasks.get(task.id)).toBeUndefined();
    });
  });
});
