import { describe, it, expect } from 'vitest';
import { tasksService } from '../../src/modules/tasks/tasks.service';
import { createTestOrgWithOwner, addTestMember } from '../helpers';
import { db } from '../../src/database/store';

describe('State Consistency Edge Cases', () => {
  describe('Task state integrity', () => {
    it('should maintain consistent state on successful update', async () => {
      const { user, org } = await createTestOrgWithOwner({ userEmail: 'sc1@t.com' });
      const task = tasksService.create(org.id, user.user.id, { title: 'Consistent' });

      tasksService.updateTask(org.id, task.id, { status: 'done' });

      const updated = db.tasks.get(task.id)!;
      expect(updated.status).toBe('done');
      expect(updated.completedAt).not.toBeNull();
    });

    it('should maintain consistent state when only title is updated', async () => {
      const { user, org } = await createTestOrgWithOwner({ userEmail: 'sc2@t.com' });
      const task = tasksService.create(org.id, user.user.id, { title: 'Original' });

      tasksService.updateTask(org.id, task.id, { title: 'New Title' });

      const updated = db.tasks.get(task.id)!;
      expect(updated.title).toBe('New Title');
      expect(updated.status).toBe('todo');
      expect(updated.completedAt).toBeNull();
    });

    it('should set completedAt before assignee check on combined update', async () => {
      const { user, org } = await createTestOrgWithOwner({ userEmail: 'sc3@t.com' });
      const task = tasksService.create(org.id, user.user.id, { title: 'State Bug' });

      try {
        tasksService.updateTask(org.id, task.id, {
          status: 'done',
          assigneeId: 'invalid-user',
        });
      } catch {
        // Expected
      }

      const result = db.tasks.get(task.id)!;
      expect(result.status).toBe('todo');
      expect(result.completedAt).not.toBeNull();
    });

    it('should handle rapid sequential updates', async () => {
      const { user, org } = await createTestOrgWithOwner({ userEmail: 'sc4@t.com' });
      const task = tasksService.create(org.id, user.user.id, { title: 'Rapid' });

      tasksService.updateTask(org.id, task.id, { status: 'in-progress' });
      tasksService.updateTask(org.id, task.id, { status: 'done' });
      tasksService.updateTask(org.id, task.id, { status: 'in-progress' });

      const final = db.tasks.get(task.id)!;
      expect(final.status).toBe('in-progress');
      expect(final.completedAt).toBeNull();
    });

    it('should handle valid reassignment with status change', async () => {
      const { user, org } = await createTestOrgWithOwner({ userEmail: 'sc5@t.com' });
      const member = await addTestMember(org.id, 'member');
      const task = tasksService.create(org.id, user.user.id, { title: 'Reassign' });

      const updated = tasksService.updateTask(org.id, task.id, {
        status: 'done',
        assigneeId: member.user.id,
      });

      expect(updated.status).toBe('done');
      expect(updated.assigneeId).toBe(member.user.id);
      expect(updated.completedAt).not.toBeNull();
    });
  });

  describe('Organization state integrity', () => {
    it('should clean up all data when org is deleted', async () => {
      const { user, org } = await createTestOrgWithOwner({ userEmail: 'sc6@t.com' });
      tasksService.create(org.id, user.user.id, { title: 'Task 1' });
      tasksService.create(org.id, user.user.id, { title: 'Task 2' });

      const { orgService } = await import('../../src/modules/organizations/org.service');
      orgService.delete(org.id);

      expect(db.organizations.get(org.id)).toBeUndefined();
      expect(db.getOrgTasks(org.id)).toHaveLength(0);
      expect(db.findBillingByOrg(org.id)).toBeUndefined();
      expect(db.getOrgMembers(org.id)).toHaveLength(0);
    });
  });
});
