import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const globalForSqlite = globalThis as typeof globalThis & { __fdeSqliteDb?: unknown };
let tmpDir: string;

beforeEach(() => {
  tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'fde-member-gitlab-'));
  process.env.SQLITE_DB_PATH = path.join(tmpDir, 'fde.db');
  globalForSqlite.__fdeSqliteDb = undefined;
});

afterEach(() => {
  globalForSqlite.__fdeSqliteDb = undefined;
  delete process.env.SQLITE_DB_PATH;
  fs.rmSync(tmpDir, { recursive: true, force: true });
  vi.restoreAllMocks();
});

vi.mock('../src/server/auth', () => ({
  getAuthFromRequest: vi.fn(),
}));

import { getAuthFromRequest } from '../src/server/auth';
import { getDb } from '../src/server/db';
import { PATCH } from '../src/app/api/members/[id]/gitlab/route';

const mockedAuth = vi.mocked(getAuthFromRequest);

function seedMember(id: string, name: string) {
  getDb().prepare(`INSERT INTO members (id, name, initials, team_group, role, specialty, mode, employment_status, mole_title, mole_variant, home_zone, knowledge_contributed, capacity_hours, grid_pos_json, zone_box_json, resource_mine_pos_json, resource_mine_name, primary_knowledge_layer_id, throughput_history_json, sort_order) VALUES (?, ?, ?, 'AI 项目组', 'FDE', 'x', '远程联调', 'active', 'x', 'sapper', 'z', 0, 40, '{}', '{}', '{}', 'm', 'tech-docs', '[]', 0)`).run(id, name, name.slice(0, 1));
}

const request = (body: unknown) =>
  new NextRequest('http://localhost/api/members/fde-cunzhong/gitlab', {
    method: 'PATCH',
    body: JSON.stringify(body),
    headers: { 'Content-Type': 'application/json' },
  });

const context = (id = 'fde-cunzhong') => ({ params: Promise.resolve({ id }) });

describe('PATCH /api/members/:id/gitlab', () => {
  it('rejects unauthenticated requests', async () => {
    mockedAuth.mockReturnValue(null);
    const res = await PATCH(request({ gitlabUsername: 'liuwenwu' }), context());
    expect(res.status).toBe(401);
  });

  it('requires admin or lead role', async () => {
    mockedAuth.mockReturnValue({ user: { id: 'u1', role: 'member' } } as never);
    const res = await PATCH(request({ gitlabUsername: 'liuwenwu' }), context());
    expect(res.status).toBe(403);
  });

  it('validates the username format', async () => {
    mockedAuth.mockReturnValue({ user: { id: 'u1', role: 'admin' } } as never);
    const res = await PATCH(request({ gitlabUsername: 'bad user!' }), context());
    expect(res.status).toBe(400);
  });

  it('returns 404 for unknown members', async () => {
    mockedAuth.mockReturnValue({ user: { id: 'u1', role: 'admin' } } as never);
    const res = await PATCH(request({ gitlabUsername: 'liuwenwu' }), context('missing'));
    expect(res.status).toBe(404);
  });

  it('saves and normalizes a gitlab username mapping', async () => {
    seedMember('fde-cunzhong', '存中');
    mockedAuth.mockReturnValue({ user: { id: 'u1', role: 'lead' } } as never);
    const res = await PATCH(request({ gitlabUsername: '@liuwenwu' }), context());
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true, memberId: 'fde-cunzhong', gitlabUsername: 'liuwenwu' });
    const row = getDb().prepare('SELECT gitlab_username FROM members WHERE id = ?').get('fde-cunzhong') as { gitlab_username: string };
    expect(row.gitlab_username).toBe('liuwenwu');
  });

  it('rejects duplicate mappings across members', async () => {
    seedMember('fde-cunzhong', '存中');
    seedMember('fde-chuke', '楚客');
    getDb().prepare("UPDATE members SET gitlab_username = 'liuwenwu' WHERE id = 'fde-chuke'").run();
    mockedAuth.mockReturnValue({ user: { id: 'u1', role: 'admin' } } as never);
    const res = await PATCH(request({ gitlabUsername: 'liuwenwu' }), context());
    expect(res.status).toBe(409);
  });

  it('clears the mapping with an empty value', async () => {
    seedMember('fde-cunzhong', '存中');
    getDb().prepare("UPDATE members SET gitlab_username = 'liuwenwu' WHERE id = 'fde-cunzhong'").run();
    mockedAuth.mockReturnValue({ user: { id: 'u1', role: 'admin' } } as never);
    const res = await PATCH(request({ gitlabUsername: '' }), context());
    expect(res.status).toBe(200);
    const row = getDb().prepare('SELECT gitlab_username FROM members WHERE id = ?').get('fde-cunzhong') as { gitlab_username: string | null };
    expect(row.gitlab_username).toBeNull();
  });
});
