import { describe, it, expect } from 'vitest';
import { registerSchema } from '../../src/modules/auth/auth.validation';

describe('Validation Edge Cases', () => {
  describe('Registration validation', () => {
    it('should reject empty name', () => {
      const result = registerSchema.safeParse({
        name: '', email: 'a@b.com', password: 'password123',
      });
      expect(result.success).toBe(false);
    });

    it('should reject short password', () => {
      const result = registerSchema.safeParse({
        name: 'X', email: 'a@b.com', password: '1234567',
      });
      expect(result.success).toBe(false);
    });

    it('should accept whitespace-only password if length is sufficient', () => {
      const result = registerSchema.safeParse({
        name: 'Test', email: 'ws@test.com', password: '        ',
      });
      expect(result.success).toBe(true);
    });

    it('should accept email ending with dot', () => {
      const result = registerSchema.safeParse({
        name: 'Test', email: 'user@example.', password: 'password123',
      });
      expect(result.success).toBe(true);
    });

    it('should reject email without @', () => {
      const result = registerSchema.safeParse({
        name: 'Test', email: 'nodomain', password: 'password123',
      });
      expect(result.success).toBe(false);
    });

    it('should accept valid email', () => {
      const result = registerSchema.safeParse({
        name: 'Test', email: 'valid@domain.com', password: 'password123',
      });
      expect(result.success).toBe(true);
    });

    it('should reject very long name', () => {
      const result = registerSchema.safeParse({
        name: 'x'.repeat(101), email: 'a@b.com', password: 'password123',
      });
      expect(result.success).toBe(false);
    });
  });
});
