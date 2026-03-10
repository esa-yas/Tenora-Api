import { v4 as uuidv4 } from 'uuid';
import * as crypto from 'crypto';
import { db } from '../../database/store';
import { NotFoundError, BadRequestError, ForbiddenError } from '../../utils/errors';

export interface Invitation {
  id: string;
  orgId: string;
  email: string;
  role: 'admin' | 'member';
  token: string;
  invitedBy: string;
  status: 'pending' | 'accepted' | 'declined' | 'revoked' | 'expired';
  expiresAt: Date;
  acceptedAt: Date | null;
  createdAt: Date;
}

export interface CreateInvitationInput {
  email: string;
  role: 'admin' | 'member';
}

const EXPIRY_DAYS = 7;
const MAX_PENDING = 50;

export class InvitationService {
  private invitations: Map<string, Invitation> = new Map();

  private generateToken(): string {
    return crypto.randomBytes(48).toString('base64url');
  }

  create(orgId: string, invitedBy: string, input: CreateInvitationInput): Invitation {
    const existingUser = db.findUserByEmail(input.email);
    if (existingUser) {
      const membership = db.findOrgMember(orgId, existingUser.id);
      if (membership) throw new BadRequestError('User is already a member');
    }

    const pending = this.listByOrg(orgId).filter((i) => i.status === 'pending');
    if (pending.length >= MAX_PENDING) {
      throw new ForbiddenError(`Max ${MAX_PENDING} pending invitations`);
    }

    const existing = pending.find((i) => i.email === input.email.toLowerCase());
    if (existing) throw new BadRequestError('Pending invitation already exists');

    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + EXPIRY_DAYS);

    const invitation: Invitation = {
      id: uuidv4(), orgId, email: input.email.toLowerCase().trim(),
      role: input.role, token: this.generateToken(), invitedBy,
      status: 'pending', expiresAt, acceptedAt: null, createdAt: new Date(),
    };

    this.invitations.set(invitation.id, invitation);
    return invitation;
  }

  accept(token: string, userId: string): Invitation {
    const inv = Array.from(this.invitations.values()).find((i) => i.token === token);
    if (!inv) throw new NotFoundError('Invalid invitation');
    if (inv.status !== 'pending') throw new BadRequestError(`Already ${inv.status}`);
    if (inv.expiresAt < new Date()) { inv.status = 'expired'; throw new BadRequestError('Expired'); }

    const user = db.users.get(userId);
    if (!user || user.email.toLowerCase() !== inv.email) {
      throw new ForbiddenError('Email mismatch');
    }

    const mid = uuidv4();
    db.orgMembers.set(mid, { id: mid, orgId: inv.orgId, userId, role: inv.role, joinedAt: new Date() });
    inv.status = 'accepted';
    inv.acceptedAt = new Date();
    return inv;
  }

  decline(token: string): Invitation {
    const inv = Array.from(this.invitations.values()).find((i) => i.token === token);
    if (!inv) throw new NotFoundError('Invalid invitation');
    if (inv.status !== 'pending') throw new BadRequestError(`Already ${inv.status}`);
    inv.status = 'declined';
    return inv;
  }

  revoke(orgId: string, id: string): Invitation {
    const inv = this.invitations.get(id);
    if (!inv || inv.orgId !== orgId) throw new NotFoundError('Not found');
    if (inv.status !== 'pending') throw new BadRequestError(`Cannot revoke: ${inv.status}`);
    inv.status = 'revoked';
    return inv;
  }

  resend(orgId: string, id: string): Invitation {
    const inv = this.invitations.get(id);
    if (!inv || inv.orgId !== orgId) throw new NotFoundError('Not found');
    const exp = new Date(); exp.setDate(exp.getDate() + EXPIRY_DAYS);
    inv.token = this.generateToken(); inv.expiresAt = exp; inv.status = 'pending';
    return inv;
  }

  listByOrg(orgId: string): Invitation[] {
    return Array.from(this.invitations.values())
      .filter((i) => i.orgId === orgId)
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  }

  listByEmail(email: string): Invitation[] {
    return Array.from(this.invitations.values())
      .filter((i) => i.email === email.toLowerCase() && i.status === 'pending');
  }

  getById(orgId: string, id: string): Invitation {
    const inv = this.invitations.get(id);
    if (!inv || inv.orgId !== orgId) throw new NotFoundError('Not found');
    return inv;
  }

  cleanupExpired(): number {
    let n = 0;
    for (const [, inv] of this.invitations) {
      if (inv.status === 'pending' && inv.expiresAt < new Date()) { inv.status = 'expired'; n++; }
    }
    return n;
  }

  clear(): void { this.invitations.clear(); }
}

export const invitationService = new InvitationService();
