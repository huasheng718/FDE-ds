import { DatabaseSync } from 'node:sqlite';
import { describe, expect, it } from 'vitest';
import { initSchema } from '../src/server/database/schema';
import { seedWorkspaceCollections, seedUsersIfNeeded } from '../src/server/database/seed';
import { writeTasks } from '../src/server/database/writeOperations';
import { INITIAL_TASKS } from '../src/data/initialFdeState';
describe('database module extraction', () => {
  it('initializes schema twice without losing persisted records', () => {
    const db = new DatabaseSync(':memory:');
    try {
      initSchema(db); seedWorkspaceCollections(db); seedUsersIfNeeded(db);
      const before = db.prepare('SELECT COUNT(*) AS count FROM tasks').get();
      initSchema(db); seedUsersIfNeeded(db);
      expect(db.prepare('SELECT COUNT(*) AS count FROM tasks').get()).toEqual(before);
      expect(Number((before as { count: number }).count)).toBe(INITIAL_TASKS.length);
    } finally { db.close(); }
  });
  it('keeps collection replacements inside caller transaction boundaries', () => {
    const db = new DatabaseSync(':memory:');
    try {
      initSchema(db); seedWorkspaceCollections(db);
      const before = db.prepare('SELECT * FROM tasks ORDER BY id').all();
      db.exec('BEGIN'); writeTasks(db, []); db.exec('ROLLBACK');
      expect(db.prepare('SELECT * FROM tasks ORDER BY id').all()).toEqual(before);
    } finally { db.close(); }
  });
});
