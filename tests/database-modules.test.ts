import { DatabaseSync } from 'node:sqlite';
import { describe, expect, it } from 'vitest';
import { initSchema } from '../src/server/database/schema';
import { writeTasks } from '../src/server/database/writeOperations';
import type { FdeTask } from '../src/types/fde';

const taskFixture: FdeTask = {
  id: 'task-fixture-1',
  title: '初始化 schema 迁移回归任务',
  projectId: 'proj-fixture',
  assigneeId: 'member-fixture',
  hours: 4,
  priority: '中',
  progress: 0,
  category: '现场部署',
};

describe('database module extraction', () => {
  it('initializes schema twice without losing persisted records', () => {
    const db = new DatabaseSync(':memory:');
    try {
      initSchema(db);
      writeTasks(db, [taskFixture]);
      const before = db.prepare('SELECT COUNT(*) AS count FROM tasks').get();
      initSchema(db);
      expect(db.prepare('SELECT COUNT(*) AS count FROM tasks').get()).toEqual(before);
      expect(Number((before as { count: number }).count)).toBe(1);
    } finally {
      db.close();
    }
  });

  it('keeps collection replacements inside caller transaction boundaries', () => {
    const db = new DatabaseSync(':memory:');
    try {
      initSchema(db);
      writeTasks(db, [taskFixture]);
      const before = db.prepare('SELECT * FROM tasks ORDER BY id').all();
      db.exec('BEGIN');
      writeTasks(db, []);
      db.exec('ROLLBACK');
      expect(db.prepare('SELECT * FROM tasks ORDER BY id').all()).toEqual(before);
    } finally {
      db.close();
    }
  });
});
