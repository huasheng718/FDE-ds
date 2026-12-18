import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { getDb } from '@/server/db';
import { listAiUsage, summarizeAiUsage } from '@/server/ai/usageQuery';

const globalForSqlite = globalThis as typeof globalThis & { __fdeSqliteDb?: unknown };
let tmpDir: string;

beforeEach(() => {
  tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'fde-ai-usage-query-'));
  process.env.SQLITE_DB_PATH = path.join(tmpDir, 'fde.db');
  globalForSqlite.__fdeSqliteDb = undefined;
});

afterEach(() => {
  globalForSqlite.__fdeSqliteDb = undefined;
  delete process.env.SQLITE_DB_PATH;
  fs.rmSync(tmpDir, { recursive: true, force: true });
});

describe('AI usage queries', () => {
  it('lists usage newest first with limit and summarizes errors', () => {
    listAiUsage();
    const insert = getDb().prepare('INSERT INTO ai_usage (id, endpoint, duration_ms, status, created_at) VALUES (?, ?, ?, ?, ?)');
    insert.run('u1', 'first', 10, 'success', '2026-01-01T00:00:00.000Z');
    insert.run('u2', 'second', 20, 'error', '2026-01-02T00:00:00.000Z');
    insert.run('u3', 'third', 30, 'success', '2026-01-03T00:00:00.000Z');

    expect(listAiUsage(2)).toEqual([
      { id: 'u3', endpoint: 'third', durationMs: 30, status: 'success', createdAt: '2026-01-03T00:00:00.000Z' },
      { id: 'u2', endpoint: 'second', durationMs: 20, status: 'error', createdAt: '2026-01-02T00:00:00.000Z' },
    ]);
    expect(summarizeAiUsage()).toEqual({ total: 3, errors: 1 });
  });
});
