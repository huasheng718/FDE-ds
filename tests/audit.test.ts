import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { recordIssueSyncEvent } from '@/server/audit';
import { getDb } from '@/server/db';

const globalForSqlite = globalThis as typeof globalThis & { __fdeSqliteDb?: unknown };
let tmpDir: string;

beforeEach(() => {
  tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'fde-audit-'));
  process.env.SQLITE_DB_PATH = path.join(tmpDir, 'fde.db');
  globalForSqlite.__fdeSqliteDb = undefined;
});

afterEach(() => {
  globalForSqlite.__fdeSqliteDb = undefined;
  delete process.env.SQLITE_DB_PATH;
  fs.rmSync(tmpDir, { recursive: true, force: true });
});

describe('issue sync audit', () => {
  it('records the sync event in SQLite', () => {
    recordIssueSyncEvent({ issueId: 'i1', action: 'sync', fromStatus: 'open', toStatus: 'pr_opened', actor: 'tester' });
    const row = getDb().prepare('SELECT * FROM issue_sync_events WHERE issue_id = ?').get('i1') as Record<string, unknown>;
    expect(row).toMatchObject({ issue_id: 'i1', action: 'sync', from_status: 'open', to_status: 'pr_opened', actor: 'tester' });
    expect(String(row.id)).toMatch(/^ise-/);
  });
});
