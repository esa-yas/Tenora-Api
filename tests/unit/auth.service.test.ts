import { describe, it, expect } from 'vitest';
import { authService } from '../../src/modules/auth/auth.service';
import { db } from '../../src/database/store';

describe('AuthService', () => {
  describe('register', () => {
    it('should register a new user successfully', async () => {
      const result = await authService.register({
        name: 'John Doe',
        email: 'john@example.com',
        password: 'securePass123',
      });

      expect(result.user).toBeDefined();
      expect(result.user.email).toBe('john@example.com');
      expect(result.user.name).toBe('John Doe');
      expect(result.tokens.accessToken).toBeDefined();
      expect(result.tokens.refreshToken).toBeDefined();
    });

    it('should hash the password', async () => {
      await authService.register({
        name: 'Jane',
        email: 'jane@example.com',
        password: 'mypassword',
      });

      const user = db.findUserByEmail('jane@example.com');
      expect(user).toBeDefined();
      expect(user!.passwordHash).not.toBe('mypassword');
      expect(user!.passwordHash).toMatch(/^\$2[aby]?\$/);
    });

    it('should reject duplicate emails', async () => {
      await authService.register({
        name: 'User 1',
        email: 'dup@example.com',
        password: 'password123',
      });

      await expect(
        authService.register({
          name: 'User 2',
          email: 'dup@example.com',
          password: 'password456',
        })
      ).rejects.toThrow('Email already registered');
    });

    it('should store a refresh token', async () => {
      const result = await authService.register({
        name: 'Token User',
        email: 'token@example.com',
        password: 'password123',
      });

      const stored = db.findRefreshToken(result.tokens.refreshToken);
      expect(stored).toBeDefined();
      expect(stored!.userId).toBe(result.user.id);
    });
  });

  describe('login', () => {
    it('should login with correct credentials', async () => {
      await authService.register({
        name: 'Login User',
        email: 'login@example.com',
        password: 'correctpass',
      });

      const result = await authService.login({
        email: 'login@example.com',
        password: 'correctpass',
      });

      expect(result.user.email).toBe('login@example.com');
      expect(result.tokens.accessToken).toBeDefined();
    });

    it('should reject wrong password', async () => {
      await authService.register({
        name: 'User',
        email: 'wrongpass@example.com',
        password: 'correctpass',
      });

      await expect(
        authService.login({
          email: 'wrongpass@example.com',
          password: 'wrongpass',
        })
      ).rejects.toThrow('Invalid email or password');
    });

    it('should reject non-existent email', async () => {
      await expect(
        authService.login({
          email: 'nonexistent@example.com',
          password: 'anything',
        })
      ).rejects.toThrow('Invalid email or password');
    });

    it('should invalidate old refresh tokens on login', async () => {
      const reg = await authService.register({
        name: 'User',
        email: 'rotate@example.com',
        password: 'password123',
      });

      // Count refresh tokens before login
      const beforeCount = Array.from(db.refreshTokens.values())
        .filter((t) => t.userId === reg.user.id).length;
      expect(beforeCount).toBe(1);

      await authService.login({
        email: 'rotate@example.com',
        password: 'password123',
      });

      // After login, old tokens deleted and one new token created
      const afterCount = Array.from(db.refreshTokens.values())
        .filter((t) => t.userId === reg.user.id).length;
      expect(afterCount).toBe(1);
    });
  });

  describe('refresh', () => {
    it('should refresh tokens successfully', async () => {
      const reg = await authService.register({
        name: 'Refresh User',
        email: 'refresh@example.com',
        password: 'password123',
      });

      const newTokens = await authService.refresh(reg.tokens.refreshToken);

      expect(newTokens.accessToken).toBeDefined();
      expect(newTokens.refreshToken).toBeDefined();
      // Verify tokens are valid strings
      expect(newTokens.accessToken.split('.')).toHaveLength(3);
      expect(newTokens.refreshToken.split('.')).toHaveLength(3);
    });

    it('should reject invalid refresh token', async () => {
      await expect(
        authService.refresh('invalid-token')
      ).rejects.toThrow('Invalid refresh token');
    });

    it('should reject expired refresh token', async () => {
      const reg = await authService.register({
        name: 'Expired User',
        email: 'expired@example.com',
        password: 'password123',
      });

      // Manually expire the token
      const stored = db.findRefreshToken(reg.tokens.refreshToken);
      expect(stored).toBeDefined();
      stored!.expiresAt = new Date(Date.now() - 1000);

      await expect(
        authService.refresh(reg.tokens.refreshToken)
      ).rejects.toThrow('Refresh token expired');
    });

    it('should remove old refresh token entry after refresh (rotation)', async () => {
      const reg = await authService.register({
        name: 'Rotation User',
        email: 'rotation@example.com',
        password: 'password123',
      });

      // Get the stored token entry ID before refresh
      const oldStored = db.findRefreshToken(reg.tokens.refreshToken);
      expect(oldStored).toBeDefined();
      const oldId = oldStored!.id;

      await authService.refresh(reg.tokens.refreshToken);

      // The old token entry (by ID) should be deleted
      expect(db.refreshTokens.get(oldId)).toBeUndefined();

      // But a new refresh token entry should exist for this user
      const userTokens = Array.from(db.refreshTokens.values())
        .filter((t) => t.userId === reg.user.id);
      expect(userTokens.length).toBeGreaterThanOrEqual(1);
    });
  });

  describe('getProfile', () => {
    it('should return user profile', async () => {
      const reg = await authService.register({
        name: 'Profile User',
        email: 'profile@example.com',
        password: 'password123',
      });

      const profile = authService.getProfile(reg.user.id);
      expect(profile.email).toBe('profile@example.com');
      expect(profile.name).toBe('Profile User');
    });

    it('should throw for non-existent user', () => {
      expect(() => authService.getProfile('nonexistent-id')).toThrow('User not found');
    });
  });
});
