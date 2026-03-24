import { describe, it, expect } from 'vitest';
import { createTestRequest } from '../helpers';

describe('Auth API', () => {
  describe('POST /api/auth/register', () => {
    it('should register a user', async () => {
      const req = createTestRequest();
      const res = await req.post('/api/auth/register').send({
        name: 'John', email: 'john@example.com', password: 'password123',
      });
      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.user.email).toBe('john@example.com');
      expect(res.body.data.tokens.accessToken).toBeDefined();
    });

    it('should reject invalid registration', async () => {
      const req = createTestRequest();
      const res = await req.post('/api/auth/register').send({
        name: '', email: 'bad', password: '123',
      });
      expect(res.status).toBe(422);
      expect(res.body.success).toBe(false);
    });

    it('should reject duplicate email', async () => {
      const req = createTestRequest();
      await req.post('/api/auth/register').send({
        name: 'A', email: 'dup@test.com', password: 'password123',
      });
      const res = await req.post('/api/auth/register').send({
        name: 'B', email: 'dup@test.com', password: 'password456',
      });
      expect(res.status).toBe(409);
    });
  });

  describe('POST /api/auth/login', () => {
    it('should login with valid credentials', async () => {
      const req = createTestRequest();
      await req.post('/api/auth/register').send({
        name: 'Login', email: 'login@test.com', password: 'password123',
      });
      const res = await req.post('/api/auth/login').send({
        email: 'login@test.com', password: 'password123',
      });
      expect(res.status).toBe(200);
      expect(res.body.data.tokens.accessToken).toBeDefined();
    });

    it('should reject wrong password', async () => {
      const req = createTestRequest();
      await req.post('/api/auth/register').send({
        name: 'X', email: 'wrong@test.com', password: 'correct',
      });
      const res = await req.post('/api/auth/login').send({
        email: 'wrong@test.com', password: 'incorrect',
      });
      expect(res.status).toBe(401);
    });
  });

  describe('POST /api/auth/refresh', () => {
    it('should refresh tokens', async () => {
      const req = createTestRequest();
      const reg = await req.post('/api/auth/register').send({
        name: 'R', email: 'ref@test.com', password: 'password123',
      });
      const res = await req.post('/api/auth/refresh').send({
        refreshToken: reg.body.data.tokens.refreshToken,
      });
      expect(res.status).toBe(200);
      expect(res.body.data.accessToken).toBeDefined();
    });

    it('should reject invalid refresh token', async () => {
      const req = createTestRequest();
      const res = await req.post('/api/auth/refresh').send({ refreshToken: 'invalid' });
      expect(res.status).toBe(401);
    });
  });

  describe('GET /api/auth/me', () => {
    it('should return profile for authenticated user', async () => {
      const req = createTestRequest();
      const reg = await req.post('/api/auth/register').send({
        name: 'Me', email: 'me@test.com', password: 'password123',
      });
      const token = reg.body.data.tokens.accessToken;
      const res = await req.get('/api/auth/me').set('Authorization', `Bearer ${token}`);
      expect(res.status).toBe(200);
      expect(res.body.data.email).toBe('me@test.com');
    });

    it('should reject unauthenticated request', async () => {
      const req = createTestRequest();
      const res = await req.get('/api/auth/me');
      expect(res.status).toBe(401);
    });
  });
});
