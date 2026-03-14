import { db } from '../src/database/store';

/**
 * Global test setup — reset the in-memory database before each test.
 */
beforeEach(() => {
  db.reset();
});
