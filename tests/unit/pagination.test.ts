import { describe, it, expect } from 'vitest';
import { paginate, parsePaginationParams } from '../../src/utils/pagination';

describe('Pagination', () => {
  const items = Array.from({ length: 11 }, (_, i) => ({ id: i + 1 }));

  describe('parsePaginationParams', () => {
    it('should use defaults for empty query', () => {
      const params = parsePaginationParams({});
      expect(params.page).toBe(1);
      expect(params.limit).toBe(20);
    });

    it('should parse valid params', () => {
      const params = parsePaginationParams({ page: '3', limit: '10' });
      expect(params.page).toBe(3);
      expect(params.limit).toBe(10);
    });

    it('should enforce minimum page of 1', () => {
      const params = parsePaginationParams({ page: '0' });
      expect(params.page).toBe(1);
    });

    it('should enforce max limit', () => {
      const params = parsePaginationParams({ limit: '999' });
      expect(params.limit).toBe(100);
    });
  });

  describe('paginate', () => {
    it('should return first page', () => {
      const result = paginate(items, { page: 1, limit: 5 });
      expect(result.data).toHaveLength(5);
      expect(result.data[0].id).toBe(1);
    });

    it('should return correct pagination metadata', () => {
      const result = paginate(items, { page: 1, limit: 5 });
      expect(result.pagination.totalItems).toBe(11);
      expect(result.pagination.page).toBe(1);
    });

    it('should calculate totalPages for uneven item count', () => {
      const result = paginate(items, { page: 1, limit: 5 });
      expect(result.pagination.totalPages).toBe(2);
    });

    it('should still return data for pages beyond totalPages', () => {
      const result = paginate(items, { page: 3, limit: 5 });
      expect(result.data).toHaveLength(1);
      expect(result.pagination.hasNextPage).toBe(false);
    });

    it('should return empty data for page beyond total', () => {
      const result = paginate(items, { page: 10, limit: 5 });
      expect(result.data).toHaveLength(0);
    });

    it('should handle exact division', () => {
      const evenItems = Array.from({ length: 10 }, (_, i) => ({ id: i }));
      const result = paginate(evenItems, { page: 1, limit: 5 });
      expect(result.pagination.totalPages).toBe(2);
    });
  });
});
