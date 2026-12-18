import { describe, expect, it } from 'vitest';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';

describe('database backup script', () => {
  it('creates an integrity-checked snapshot and retains the requested count', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'fde-backup-test-'));
    const dbPath = path.join(dir, 'fde.db');
    const db = new DatabaseSync(dbPath);
    db.exec('CREATE TABLE sample (value INTEGER); INSERT INTO sample VALUES (42);');
    db.close();
    try {
      const env = { ...process.env, SQLITE_DB_PATH: dbPath };
      for (let i = 0; i < 2; i += 1) {
        execFileSync(process.execPath, ['scripts/db-backup.mjs', '--retain', '1'], {
          cwd: process.cwd(),
          env,
          encoding: 'utf8',
        });
      }
      const backupRoot = path.join(dir, 'backups');
      const dirs = fs.readdirSync(backupRoot);
      expect(dirs).toHaveLength(1);
      const copy = new DatabaseSync(path.join(backupRoot, dirs[0], 'fde.db'), { readOnly: true });
      expect(copy.prepare('SELECT value FROM sample').get()).toMatchObject({ value: 42 });
      copy.close();
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
