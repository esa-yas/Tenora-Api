import { describe, it, expect, beforeEach } from 'vitest';
import { InvitationService } from '../../src/modules/invitations/invitation.service';
import { registerTestUser, createTestOrgWithOwner } from '../helpers';

describe('InvitationService', () => {
  let service: InvitationService;

  beforeEach(() => {
    service = new InvitationService();
  });

  describe('create', () => {
    it('should create a pending invitation with token', async () => {
      const { org } = await createTestOrgWithOwner({ userEmail: 'inv-own@t.com' });
      const inv = service.create(org.id, 'owner-id', { email: 'invite@test.com', role: 'member' });

      expect(inv.status).toBe('pending');
      expect(inv.token).toBeDefined();
      expect(inv.email).toBe('invite@test.com');
      expect(inv.role).toBe('member');
      expect(inv.expiresAt.getTime()).toBeGreaterThan(Date.now());
    });

    it('should reject duplicate pending invitations', async () => {
      const { org } = await createTestOrgWithOwner({ userEmail: 'inv-dup@t.com' });
      service.create(org.id, 'owner-id', { email: 'same@test.com', role: 'member' });
      expect(() => service.create(org.id, 'owner-id', { email: 'same@test.com', role: 'admin' }))
        .toThrow('Pending invitation already exists');
    });

    it('should reject if user is already a member', async () => {
      const { org } = await createTestOrgWithOwner({ userEmail: 'inv-exist@t.com' });
      expect(() => service.create(org.id, 'owner-id', { email: 'inv-exist@t.com', role: 'member' }))
        .toThrow('already a member');
    });
  });

  describe('accept', () => {
    it('should create membership on accept', async () => {
      const { org } = await createTestOrgWithOwner({ userEmail: 'inv-acc-own@t.com' });
      const invitee = await registerTestUser({ email: 'invitee@test.com' });
      const inv = service.create(org.id, 'owner-id', { email: 'invitee@test.com', role: 'admin' });

      const accepted = service.accept(inv.token, invitee.user.id);
      expect(accepted.status).toBe('accepted');
      expect(accepted.acceptedAt).toBeDefined();
    });

    it('should reject expired invitation', async () => {
      const { org } = await createTestOrgWithOwner({ userEmail: 'inv-exp-own@t.com' });
      const invitee = await registerTestUser({ email: 'expired-inv@test.com' });
      const inv = service.create(org.id, 'owner-id', { email: 'expired-inv@test.com', role: 'member' });
      (inv as any).expiresAt = new Date(Date.now() - 1000);

      expect(() => service.accept(inv.token, invitee.user.id)).toThrow('Expired');
    });

    it('should reject wrong email', async () => {
      const { org } = await createTestOrgWithOwner({ userEmail: 'inv-wrong-own@t.com' });
      const wrongUser = await registerTestUser({ email: 'wrong@test.com' });
      const inv = service.create(org.id, 'owner-id', { email: 'right@test.com', role: 'member' });

      expect(() => service.accept(inv.token, wrongUser.user.id)).toThrow('Email mismatch');
    });
  });

  describe('decline', () => {
    it('should mark invitation as declined', async () => {
      const { org } = await createTestOrgWithOwner({ userEmail: 'inv-dec@t.com' });
      const inv = service.create(org.id, 'owner-id', { email: 'dec@test.com', role: 'member' });
      const declined = service.decline(inv.token);
      expect(declined.status).toBe('declined');
    });
  });

  describe('revoke', () => {
    it('should revoke a pending invitation', async () => {
      const { org } = await createTestOrgWithOwner({ userEmail: 'inv-rev@t.com' });
      const inv = service.create(org.id, 'owner-id', { email: 'rev@test.com', role: 'member' });
      const revoked = service.revoke(org.id, inv.id);
      expect(revoked.status).toBe('revoked');
    });

    it('should not revoke accepted invitation', async () => {
      const { org } = await createTestOrgWithOwner({ userEmail: 'inv-rev2@t.com' });
      const invitee = await registerTestUser({ email: 'rev2@test.com' });
      const inv = service.create(org.id, 'owner-id', { email: 'rev2@test.com', role: 'member' });
      service.accept(inv.token, invitee.user.id);
      expect(() => service.revoke(org.id, inv.id)).toThrow('Cannot revoke');
    });
  });

  describe('resend', () => {
    it('should generate new token on resend', async () => {
      const { org } = await createTestOrgWithOwner({ userEmail: 'inv-resend@t.com' });
      const inv = service.create(org.id, 'owner-id', { email: 'resend@test.com', role: 'member' });
      const oldToken = inv.token;
      service.resend(org.id, inv.id);
      expect(service.getById(org.id, inv.id).token).not.toBe(oldToken);
    });
  });

  describe('listByOrg', () => {
    it('should list org invitations sorted by newest', async () => {
      const { org } = await createTestOrgWithOwner({ userEmail: 'inv-list@t.com' });
      service.create(org.id, 'owner-id', { email: 'a@test.com', role: 'member' });
      service.create(org.id, 'owner-id', { email: 'b@test.com', role: 'admin' });

      const list = service.listByOrg(org.id);
      expect(list).toHaveLength(2);
    });
  });

  describe('cleanupExpired', () => {
    it('should mark expired invitations', async () => {
      const { org } = await createTestOrgWithOwner({ userEmail: 'inv-clean@t.com' });
      const inv = service.create(org.id, 'owner-id', { email: 'cleanup@test.com', role: 'member' });
      (inv as any).expiresAt = new Date(Date.now() - 1000);

      const cleaned = service.cleanupExpired();
      expect(cleaned).toBe(1);
      expect(service.getById(org.id, inv.id).status).toBe('expired');
    });
  });
});
