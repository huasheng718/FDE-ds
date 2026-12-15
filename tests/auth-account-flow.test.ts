import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import os from 'node:os';
import path from 'node:path';
import fs from 'node:fs';
import {
  authenticateUser,
  listAdminAccounts,
  preRegisterEmail,
  registerUser,
  reviewAccount,
} from '../src/server/auth';
import { getDb } from '../src/server/db';

const globalForSqlite = globalThis as typeof globalThis & { __fdeSqliteDb?: unknown };

function resetDb(): void {
  globalForSqlite.__fdeSqliteDb = undefined;
}

let tmpDir: string;

beforeEach(() => {
  tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'fde-auth-flow-'));
  process.env.SQLITE_DB_PATH = path.join(tmpDir, 'fde.db');
  resetDb();
});

afterEach(() => {
  resetDb();
  delete process.env.SQLITE_DB_PATH;
  fs.rmSync(tmpDir, { recursive: true, force: true });
});

describe('account registration / approval flow', () => {
  it('turns an unregistered email into pending without issuing a session', () => {
    const r = registerUser({
      name: '张三',
      email: 'zhangsan@x.com',
      password: 'secret1',
      department: '',
      role: 'member',
      workspaceName: '',
      deviceLabel: 'test',
    });
    expect(r.status).toBe('pending');
    expect(r.token).toBeNull();

    const auth = authenticateUser({
      email: 'zhangsan@x.com',
      password: 'secret1',
      deviceLabel: 'test',
    });
    expect(auth).toMatchObject({ error: 'PENDING_APPROVAL' });
  });

  it('auto-binds and activates a pre-registered email with a session token', () => {
    preRegisterEmail({ email: 'lisi@x.com', memberId: 'fde-lifu', role: 'member' });
    const r = registerUser({
      name: '李四',
      email: 'lisi@x.com',
      password: 'secret1',
      department: '',
      role: 'member',
      workspaceName: '',
      deviceLabel: 'test',
    });
    expect(r.status).toBe('active');
    expect(r.token).toBeTruthy();
    expect(r.user.memberId).toBe('fde-lifu');

    const auth = authenticateUser({
      email: 'lisi@x.com',
      password: 'secret1',
      deviceLabel: 'test',
    });
    expect(auth).not.toHaveProperty('error');
  });

  it('approves a pending account into an active login', () => {
    const r = registerUser({
      name: '王五',
      email: 'wangwu@x.com',
      password: 'secret1',
      department: '',
      role: 'member',
      workspaceName: '',
      deviceLabel: 'test',
    });
    expect(r.status).toBe('pending');

    reviewAccount(r.user.id, 'approve');
    const auth = authenticateUser({
      email: 'wangwu@x.com',
      password: 'secret1',
      deviceLabel: 'test',
    });
    expect(auth).not.toHaveProperty('error');
  });

  it('rejects a pending account so it cannot log in', () => {
    const r = registerUser({
      name: '赵六',
      email: 'zhaoliu@x.com',
      password: 'secret1',
      department: '',
      role: 'member',
      workspaceName: '',
      deviceLabel: 'test',
    });
    reviewAccount(r.user.id, 'reject');
    const auth = authenticateUser({
      email: 'zhaoliu@x.com',
      password: 'secret1',
      deviceLabel: 'test',
    });
    expect(auth).toMatchObject({ error: 'ACCOUNT_REJECTED' });
  });

  it('disabling revokes all sessions immediately and blocks login', () => {
    preRegisterEmail({ email: 'sunqi@x.com' });
    const r = registerUser({
      name: '孙七',
      email: 'sunqi@x.com',
      password: 'secret1',
      department: '',
      role: 'member',
      workspaceName: '',
      deviceLabel: 'test',
    });
    expect(r.status).toBe('active');
    expect(r.token).toBeTruthy();

    reviewAccount(r.user.id, 'disable');

    const db = getDb();
    const row = db
      .prepare('SELECT COUNT(*) AS cnt FROM sessions WHERE user_id = ?')
      .get(r.user.id) as { cnt: number };
    expect(Number(row.cnt)).toBe(0);

    const auth = authenticateUser({
      email: 'sunqi@x.com',
      password: 'secret1',
      deviceLabel: 'test',
    });
    expect(auth).toMatchObject({ error: 'ACCOUNT_DISABLED' });
  });

  it('restores a disabled account so it can log in again', () => {
    preRegisterEmail({ email: 'zhouba@x.com' });
    const r = registerUser({
      name: '周八',
      email: 'zhouba@x.com',
      password: 'secret1',
      department: '',
      role: 'member',
      workspaceName: '',
      deviceLabel: 'test',
    });
    reviewAccount(r.user.id, 'disable');
    expect(
      authenticateUser({ email: 'zhouba@x.com', password: 'secret1', deviceLabel: 'test' }),
    ).toMatchObject({ error: 'ACCOUNT_DISABLED' });

    reviewAccount(r.user.id, 'restore');
    expect(
      authenticateUser({ email: 'zhouba@x.com', password: 'secret1', deviceLabel: 'test' }),
    ).not.toHaveProperty('error');
  });

  it('lists pre-registered invites and user accounts with their statuses', () => {
    preRegisterEmail({ email: 'invited@x.com', role: 'bp_viewer' });
    const pending = registerUser({
      name: '吴九',
      email: 'wujiu@x.com',
      password: 'secret1',
      department: '',
      role: 'member',
      workspaceName: '',
      deviceLabel: 'test',
    });

    const accounts = listAdminAccounts();
    const invite = accounts.find((a) => a.email === 'invited@x.com');
    const pendingRow = accounts.find((a) => a.id === pending.user.id);

    expect(invite).toMatchObject({ kind: 'invite', status: 'invited', role: 'bp_viewer' });
    expect(pendingRow).toMatchObject({ kind: 'user', status: 'pending' });
  });
});
