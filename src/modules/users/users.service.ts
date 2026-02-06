import { db } from '../../database/store';
import { NotFoundError } from '../../utils/errors';

export interface PublicUser {
  id: string;
  email: string;
  name: string;
  createdAt: Date;
}

/**
 * Users service — read-only user profile operations.
 */
export class UsersService {
  getById(userId: string): PublicUser {
    const user = db.users.get(userId);
    if (!user) {
      throw new NotFoundError('User not found');
    }
    return {
      id: user.id,
      email: user.email,
      name: user.name,
      createdAt: user.createdAt,
    };
  }

  getByEmail(email: string): PublicUser | null {
    const user = db.findUserByEmail(email);
    if (!user) {
      return null;
    }
    return {
      id: user.id,
      email: user.email,
      name: user.name,
      createdAt: user.createdAt,
    };
  }
}

export const usersService = new UsersService();
