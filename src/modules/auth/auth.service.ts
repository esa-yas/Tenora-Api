import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { v4 as uuidv4 } from 'uuid';
import { config } from '../../config';
import { db } from '../../database/store';
import { User, RefreshToken } from '../../database/types';
import {
  BadRequestError,
  ConflictError,
  UnauthorizedError,
} from '../../utils/errors';
import { RegisterInput, LoginInput } from './auth.validation';

export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
}

export interface UserProfile {
  id: string;
  email: string;
  name: string;
  createdAt: Date;
}

/**
 * Authentication service handling registration, login, and token management.
 */
export class AuthService {
  /**
   * Register a new user.
   */
  async register(input: RegisterInput): Promise<{ user: UserProfile; tokens: AuthTokens }> {
    // Check if email already exists
    const existing = db.findUserByEmail(input.email);
    if (existing) {
      throw new ConflictError('Email already registered');
    }

    // Hash password
    const passwordHash = await bcrypt.hash(input.password, config.bcrypt.saltRounds);

    // Create user
    const userId = uuidv4();
    const now = new Date();
    const user: User = {
      id: userId,
      email: input.email,
      name: input.name,
      passwordHash,
      createdAt: now,
      updatedAt: now,
    };

    db.users.set(userId, user);

    // Generate tokens
    const tokens = this.generateTokens(userId, input.email);
    await this.storeRefreshToken(userId, tokens.refreshToken);

    return {
      user: this.toUserProfile(user),
      tokens,
    };
  }

  /**
   * Login with email and password.
   */
  async login(input: LoginInput): Promise<{ user: UserProfile; tokens: AuthTokens }> {
    const user = db.findUserByEmail(input.email);
    if (!user) {
      throw new UnauthorizedError('Invalid email or password');
    }

    const isValid = await bcrypt.compare(input.password, user.passwordHash);
    if (!isValid) {
      throw new UnauthorizedError('Invalid email or password');
    }

    // Generate tokens
    const tokens = this.generateTokens(user.id, user.email);

    // Invalidate old refresh tokens and store new one
    db.deleteUserRefreshTokens(user.id);
    await this.storeRefreshToken(user.id, tokens.refreshToken);

    return {
      user: this.toUserProfile(user),
      tokens,
    };
  }

  /**
   * Refresh access token using a valid refresh token.
   */
  async refresh(refreshToken: string): Promise<AuthTokens> {
    // Find the stored refresh token
    const stored = db.findRefreshToken(refreshToken);
    if (!stored) {
      throw new UnauthorizedError('Invalid refresh token');
    }

    // Check expiration
    if (stored.expiresAt < new Date()) {
      // Clean up expired token
      db.refreshTokens.delete(stored.id);
      throw new UnauthorizedError('Refresh token expired');
    }

    // Verify user still exists
    const user = db.users.get(stored.userId);
    if (!user) {
      throw new UnauthorizedError('User not found');
    }

    // Rotate tokens
    db.refreshTokens.delete(stored.id);
    const tokens = this.generateTokens(user.id, user.email);
    await this.storeRefreshToken(user.id, tokens.refreshToken);

    return tokens;
  }

  /**
   * Get user profile by ID.
   */
  getProfile(userId: string): UserProfile {
    const user = db.users.get(userId);
    if (!user) {
      throw new BadRequestError('User not found');
    }
    return this.toUserProfile(user);
  }

  // ─── Private Helpers ────────────────────────────────────

  private generateTokens(userId: string, email: string): AuthTokens {
    const accessToken = jwt.sign(
      { userId, email },
      config.jwt.accessSecret,
      { expiresIn: 900 } // 15 minutes in seconds
    );

    const refreshToken = jwt.sign(
      { userId, email, type: 'refresh' },
      config.jwt.refreshSecret,
      { expiresIn: 604800 } // 7 days in seconds
    );

    return { accessToken, refreshToken };
  }

  private async storeRefreshToken(userId: string, token: string): Promise<void> {
    const id = uuidv4();
    const now = new Date();
    const expiresAt = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000); // 7 days

    const refreshToken: RefreshToken = {
      id,
      userId,
      token,
      expiresAt,
      createdAt: now,
    };

    db.refreshTokens.set(id, refreshToken);
  }

  private toUserProfile(user: User): UserProfile {
    return {
      id: user.id,
      email: user.email,
      name: user.name,
      createdAt: user.createdAt,
    };
  }
}

export const authService = new AuthService();
