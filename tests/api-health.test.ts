import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { GET } from '@/app/api/health/route';

const globalForSqlite = globalThis as typeof globalThis & { __fdeSqliteDb?: unknown };
let tmpDir: string;

beforeEach(() => {
  tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'fde-api-health-'));
  process.env.SQLITE_DB_PATH = path.join(tmpDir, 'fde.db');
  globalForSqlite.__fdeSqliteDb = undefined;
});

afterEach(() => {
  globalForSqlite.__fdeSqliteDb = undefined;
  delete process.env.SQLITE_DB_PATH;
  fs.rmSync(tmpDir, { recursive: true, force: true });
});

describe('GET /api/health', () => {
  it('reports sqlite health and feature configuration flags', async () => { const response = await GET(); expect(response.status).toBe(200); const body = await response.json(); expect(body).toMatchObject({ ok: true, engine: 'sqlite' }); expect(typeof body.aiConfigured).toBe('boolean'); expect(typeof body.githubConfigured).toBe('boolean'); });
});
