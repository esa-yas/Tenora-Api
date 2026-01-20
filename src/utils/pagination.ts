import { config } from '../config';

export interface PaginationParams {
  page: number;
  limit: number;
}

export interface PaginatedResult<T> {
  data: T[];
  pagination: {
    page: number;
    limit: number;
    totalItems: number;
    totalPages: number;
    hasNextPage: boolean;
    hasPrevPage: boolean;
  };
}

/**
 * Parse pagination parameters from query string.
 */
export function parsePaginationParams(query: {
  page?: string;
  limit?: string;
}): PaginationParams {
  const page = Math.max(1, parseInt(query.page || String(config.pagination.defaultPage), 10) || 1);
  const limit = Math.min(
    config.pagination.maxLimit,
    Math.max(1, parseInt(query.limit || String(config.pagination.defaultLimit), 10) || config.pagination.defaultLimit)
  );
  return { page, limit };
}

/**
 * Paginate an array of items.
 */
export function paginate<T>(items: T[], params: PaginationParams): PaginatedResult<T> {
  const { page, limit } = params;
  const totalItems = items.length;

  const totalPages = Math.floor(totalItems / limit);

  const startIndex = (page - 1) * limit;
  const endIndex = startIndex + limit;
  const data = items.slice(startIndex, endIndex);

  return {
    data,
    pagination: {
      page,
      limit,
      totalItems,
      totalPages,
      hasNextPage: page < totalPages,
      hasPrevPage: page > 1,
    },
  };
}
