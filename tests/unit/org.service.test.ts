import { describe, it, expect } from 'vitest';
import { orgService } from '../../src/modules/organizations/org.service';
import { registerTestUser, createTestOrgWithOwner, addTestMember } from '../helpers';
import { db } from '../../src/database/store';

describe('OrgService', () => {
  describe('create', () => {
    it('should create an organization with the creator as owner', async () => {
      const user = await registerTestUser({ email: 'creator@test.com' });
      const org = orgService.create(user.user.id, {
        name: 'My Org',
        description: 'Test org',
      });

      expect(org.name).toBe('My Org');
      expect(org.description).toBe('Test org');
      expect(org.id).toBeDefined();

      // Creator should be owner
      const membership = db.findOrgMember(org.id, user.user.id);
      expect(membership).toBeDefined();
      expect(membership!.role).toBe('owner');
    });

    it('should initialize billing record with default quota', async () => {
      const user = await registerTestUser({ email: 'billing@test.com' });
      const org = orgService.create(user.user.id, { name: 'Billing Org', description: '' });

      const billing = db.findBillingByOrg(org.id);
      expect(billing).toBeDefined();
      expect(billing!.quota).toBe(1000);
      expect(billing!.usedCalls).toBe(0);
    });
  });

  describe('listUserOrgs', () => {
    it('should list orgs the user belongs to', async () => {
      const user = await registerTestUser({ email: 'list@test.com' });
      orgService.create(user.user.id, { name: 'Org 1', description: '' });
      orgService.create(user.user.id, { name: 'Org 2', description: '' });

      const orgs = orgService.listUserOrgs(user.user.id);
      expect(orgs).toHaveLength(2);
      expect(orgs.map((o) => o.name)).toContain('Org 1');
      expect(orgs.map((o) => o.name)).toContain('Org 2');
    });

    it('should return empty list for user with no orgs', async () => {
      const user = await registerTestUser({ email: 'noorg@test.com' });
      const orgs = orgService.listUserOrgs(user.user.id);
      expect(orgs).toHaveLength(0);
    });
  });

  describe('update', () => {
    it('should update org name and description', async () => {
      const { user, org } = await createTestOrgWithOwner({ userEmail: 'upd@test.com' });
      const updated = orgService.update(org.id, { name: 'Updated Name' });
      expect(updated.name).toBe('Updated Name');
    });

    it('should throw for non-existent org', () => {
      expect(() => orgService.update('fake-id', { name: 'X' })).toThrow('Organization not found');
    });
  });

  describe('delete', () => {
    it('should delete org and all related data', async () => {
      const { org } = await createTestOrgWithOwner({ userEmail: 'del@test.com' });
      orgService.delete(org.id);
      expect(db.organizations.get(org.id)).toBeUndefined();
      expect(db.findBillingByOrg(org.id)).toBeUndefined();
    });

    it('should throw for non-existent org', () => {
      expect(() => orgService.delete('fake-id')).toThrow('Organization not found');
    });
  });

  describe('addMember', () => {
    it('should add a member with specified role', async () => {
      const { org } = await createTestOrgWithOwner({ userEmail: 'addowner@test.com' });
      const newUser = await registerTestUser({ email: 'newmember@test.com' });

      const member = orgService.addMember(org.id, {
        email: 'newmember@test.com',
        role: 'admin',
      });

      expect(member.role).toBe('admin');
      expect(member.userId).toBe(newUser.user.id);
    });

    it('should reject adding a user who is already a member', async () => {
      const { org } = await createTestOrgWithOwner({ userEmail: 'adddup@test.com' });
      const newUser = await registerTestUser({ email: 'dupmember@test.com' });

      orgService.addMember(org.id, { email: 'dupmember@test.com', role: 'member' });

      expect(() =>
        orgService.addMember(org.id, { email: 'dupmember@test.com', role: 'member' })
      ).toThrow('User is already a member');
    });

    it('should reject adding a non-existent user', async () => {
      const { org } = await createTestOrgWithOwner({ userEmail: 'addne@test.com' });
      expect(() =>
        orgService.addMember(org.id, { email: 'nobody@test.com', role: 'member' })
      ).toThrow('User not found with that email');
    });
  });

  describe('updateMemberRole', () => {
    it('should update member role', async () => {
      const { org } = await createTestOrgWithOwner({ userEmail: 'roleowner@test.com' });
      const member = await addTestMember(org.id, 'member');

      const updated = orgService.updateMemberRole(org.id, member.user.id, 'admin');
      expect(updated.role).toBe('admin');
    });

    it('should not allow changing owner role', async () => {
      const { user, org } = await createTestOrgWithOwner({ userEmail: 'norole@test.com' });
      expect(() => orgService.updateMemberRole(org.id, user.user.id, 'admin')).toThrow(
        "Cannot change the owner's role"
      );
    });

    it('should not allow promoting to owner', async () => {
      const { org } = await createTestOrgWithOwner({ userEmail: 'nopromo@test.com' });
      const member = await addTestMember(org.id, 'member');

      expect(() => orgService.updateMemberRole(org.id, member.user.id, 'owner')).toThrow(
        'Cannot promote a member to owner'
      );
    });
  });

  describe('removeMember', () => {
    it('should allow owner to remove a member', async () => {
      const { user: owner, org } = await createTestOrgWithOwner({ userEmail: 'rmowner@test.com' });
      const member = await addTestMember(org.id, 'member');

      orgService.removeMember(org.id, member.user.id, owner.user.id);
      expect(db.findOrgMember(org.id, member.user.id)).toBeUndefined();
    });

    it('should allow self-removal', async () => {
      const { org } = await createTestOrgWithOwner({ userEmail: 'selfrmowner@test.com' });
      const member = await addTestMember(org.id, 'member');

      orgService.removeMember(org.id, member.user.id, member.user.id);
      expect(db.findOrgMember(org.id, member.user.id)).toBeUndefined();
    });

    it('should not allow removing the owner', async () => {
      const { user: owner, org } = await createTestOrgWithOwner({ userEmail: 'nrmowner@test.com' });
      const member = await addTestMember(org.id, 'member');

      expect(() =>
        orgService.removeMember(org.id, owner.user.id, member.user.id)
      ).toThrow('Cannot remove the organization owner');
    });

    it('should allow a regular member to remove another member', async () => {
      const { org } = await createTestOrgWithOwner({ userEmail: 'bugowner@test.com' });
      const member1 = await addTestMember(org.id, 'member');
      const member2 = await addTestMember(org.id, 'member');

      orgService.removeMember(org.id, member2.user.id, member1.user.id);

      expect(db.findOrgMember(org.id, member2.user.id)).toBeUndefined();
    });
  });
});
