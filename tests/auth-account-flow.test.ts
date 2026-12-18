import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import os from 'node:os';
import path from 'node:path';
import fs from 'node:fs';
import { NextRequest } from 'next/server';
import {
  authenticateUser,
  claimAdminBootstrap,
  getAuthFromRequest,
  isBootstrapNeeded,
  listAdminAccounts,
  preRegisterPhone,
  registerUser,
  reviewAccount,
  updateAccountPhone,
} from '../src/server/auth';
import { getDb } from '../src/server/db';
import { listDirectoryAccounts } from '../src/server/userSettings';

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

function registerPhone(phone: string, overrides: Record<string, unknown> = {}) {
  return registerUser({
    name: '测试用户',
    phone,
    password: 'secret1',
    department: '',
    role: 'member',
    workspaceName: '',
    deviceLabel: 'test',
    ...overrides,
  });
}

describe('account registration / approval flow (phone identity)', () => {
  it('masks phone numbers in the unauthenticated workspace directory', () => {
    claimAdminBootstrap({
      phone: '13000130000',
      name: '目录管理员',
      password: 'admin123',
      deviceLabel: 'test',
    });
    const entry = listDirectoryAccounts().find((account) => account.name === '目录管理员');
    expect(entry?.phone).toBe('130****0000');
    expect(listDirectoryAccounts().every((account) => !account.phone || account.phone.includes('****'))).toBe(true);
  });

  it('turns an unregistered phone into pending without issuing a session', () => {
    const r = registerPhone('13800138000');
    expect(r.status).toBe('pending');
    expect(r.token).toBeNull();
    expect(r.user.phone).toBe('13800138000');

    const auth = authenticateUser({
      phone: '13800138000',
      password: 'secret1',
      deviceLabel: 'test',
    });
    expect(auth).toMatchObject({ error: 'PENDING_APPROVAL' });
  });

  it('auto-binds and activates a pre-registered phone with a session token', () => {
    const accounts = preRegisterPhone({
      phone: '+86 139-0013-9000',
      email: 'lisi@x.com',
      memberId: 'fde-lifu',
      role: 'member',
    });
    const invite = accounts.find((a) => a.phone === '13900139000');
    expect(invite).toMatchObject({
      kind: 'invite',
      status: 'invited',
      phone: '13900139000',
      email: 'lisi@x.com',
    });

    const r = registerPhone('13900139000', { name: '李四', email: 'LISI@x.com' });
    expect(r.status).toBe('active');
    expect(r.token).toBeTruthy();
    expect(r.user.memberId).toBe('fde-lifu');
    expect(r.user.phone).toBe('13900139000');

    const auth = authenticateUser({
      phone: '+86 139 0013 9000',
      password: 'secret1',
      deviceLabel: 'test',
    });
    expect(auth).not.toHaveProperty('error');
    if (!('error' in auth)) {
      expect(auth.user.id).toBe(r.user.id);
    }
  });

  it('allows optional contact email and stores none when omitted', () => {
    const r = registerPhone('13500135000');
    expect(r.status).toBe('pending');
    expect(r.user.email).toBe('');

    const account = listAdminAccounts().find((a) => a.id === r.user.id);
    expect(account).toMatchObject({ kind: 'user', status: 'pending', phone: '13500135000' });
    expect(account?.email).toBeUndefined();
  });

  it('rejects duplicate phone registration including +86 variants', () => {
    preRegisterPhone({ phone: '13800138000' });
    registerPhone('13800138000');
    expect(() => registerPhone('+86 138 0013 8000')).toThrow('PHONE_EXISTS');
  });

  it('rejects invalid phone numbers and weak passwords', () => {
    expect(() => registerPhone('12345678901')).toThrow('INVALID_PHONE');
    expect(() => registerPhone('23800138000')).toThrow('INVALID_PHONE');
    expect(() => registerPhone('13800138000', { password: '123' })).toThrow('WEAK_PASSWORD');
  });

  it('approves a pending account into an active login', () => {
    const r = registerPhone('13700137000');
    expect(r.status).toBe('pending');

    reviewAccount(r.user.id, 'approve');
    const auth = authenticateUser({
      phone: '13700137000',
      password: 'secret1',
      deviceLabel: 'test',
    });
    expect(auth).not.toHaveProperty('error');
  });

  it('rejects a pending account so it cannot log in', () => {
    const r = registerPhone('13600136000');
    reviewAccount(r.user.id, 'reject');
    const auth = authenticateUser({
      phone: '13600136000',
      password: 'secret1',
      deviceLabel: 'test',
    });
    expect(auth).toMatchObject({ error: 'ACCOUNT_REJECTED' });
  });

  it('disabling revokes all sessions immediately and blocks login', () => {
    preRegisterPhone({ phone: '13400134000' });
    const r = registerPhone('13400134000');
    expect(r.status).toBe('active');
    expect(r.token).toBeTruthy();

    reviewAccount(r.user.id, 'disable');

    const db = getDb();
    const row = db
      .prepare('SELECT COUNT(*) AS cnt FROM sessions WHERE user_id = ?')
      .get(r.user.id) as { cnt: number };
    expect(Number(row.cnt)).toBe(0);

    // 已签发的 token 立即失效
    const request = new NextRequest('http://localhost/api/auth/session', {
      headers: { authorization: `Bearer ${r.token}` },
    });
    expect(getAuthFromRequest(request)).toBeNull();

    const auth = authenticateUser({
      phone: '13400134000',
      password: 'secret1',
      deviceLabel: 'test',
    });
    expect(auth).toMatchObject({ error: 'ACCOUNT_DISABLED' });
  });

  it('restores a disabled account so it can log in again', () => {
    preRegisterPhone({ phone: '13300133000' });
    const r = registerPhone('13300133000');
    reviewAccount(r.user.id, 'disable');
    expect(
      authenticateUser({ phone: '13300133000', password: 'secret1', deviceLabel: 'test' }),
    ).toMatchObject({ error: 'ACCOUNT_DISABLED' });

    reviewAccount(r.user.id, 'restore');
    expect(
      authenticateUser({ phone: '13300133000', password: 'secret1', deviceLabel: 'test' }),
    ).not.toHaveProperty('error');
  });

  it('lists pre-registered invites and user accounts with phones and statuses', () => {
    preRegisterPhone({ phone: '13200132000', role: 'bp_viewer' });
    const pending = registerPhone('13100131000');

    const accounts = listAdminAccounts();
    const invite = accounts.find((a) => a.phone === '13200132000');
    const pendingRow = accounts.find((a) => a.id === pending.user.id);

    expect(invite).toMatchObject({ kind: 'invite', status: 'invited', role: 'bp_viewer' });
    expect(pendingRow).toMatchObject({
      kind: 'user',
      status: 'pending',
      phone: '13100131000',
    });
  });

  it('rejects pre-registering a phone that already has a user account', () => {
    registerPhone('13000130000');
    expect(() => preRegisterPhone({ phone: '13000130000' })).toThrow('PHONE_EXISTS');
    expect(() => preRegisterPhone({ phone: '123' })).toThrow('INVALID_PHONE');
  });

  it('rejects duplicate pre-registration for new-member onboarding while keeping default upsert behavior', () => {
    preRegisterPhone({ phone: '13900139000', name: '已有预登记' });
    expect(() =>
      preRegisterPhone({
        phone: '13900139000',
        name: '重复成员',
        memberId: 'fde-new',
        rejectExistingInvite: true,
      }),
    ).toThrow('PHONE_EXISTS');

    const accounts = preRegisterPhone({ phone: '13900139000', name: '更新预登记' });
    expect(
      accounts.find((a) => a.kind === 'invite' && a.phone === '13900139000')?.name,
    ).toBe('更新预登记');
  });

  it('lets an admin backfill or change a login phone with normalization and uniqueness', () => {
    preRegisterPhone({ phone: '13900139000' });
    const r = registerPhone('13900139000');
    expect(r.status).toBe('active');

    const updated = updateAccountPhone(r.user.id, '+86 138-0013-8000');
    expect(updated.find((a) => a.id === r.user.id)?.phone).toBe('13800138000');

    expect(
      authenticateUser({ phone: '13800138000', password: 'secret1', deviceLabel: 'test' }),
    ).not.toHaveProperty('error');
    expect(
      authenticateUser({ phone: '13900139000', password: 'secret1', deviceLabel: 'test' }),
    ).toMatchObject({ error: 'INVALID_CREDENTIALS' });

    // 冲突与非法输入
    const other = registerPhone('13700137000');
    expect(() => updateAccountPhone(other.user.id, '13800138000')).toThrow('PHONE_EXISTS');
    expect(() => updateAccountPhone(other.user.id, '12345')).toThrow('INVALID_PHONE');
    expect(() => updateAccountPhone('not-a-user', '13600136000')).toThrow('USER_NOT_FOUND');
  });

  it('releases an old phone after the account changes phone so it can be pre-registered again', () => {
    preRegisterPhone({ phone: '13900139000', email: 'old@x.com' });
    const r = registerPhone('13900139000', { email: 'old@x.com' });
    expect(r.status).toBe('active');

    updateAccountPhone(r.user.id, '13800138000');
    const accounts = preRegisterPhone({
      phone: '13900139000',
      email: 'new@x.com',
      name: '新同事',
    });
    expect(
      accounts.some((a) => a.kind === 'invite' && a.phone === '13900139000'),
    ).toBe(true);
  });

  it('lets an admin set the phone on a pending invite so it auto-activates on register', () => {
    const accounts = preRegisterPhone({ phone: '13000130000', name: '待注册' });
    const invite = accounts.find((a) => a.kind === 'invite' && a.phone === '13000130000');
    expect(invite).toBeTruthy();

    updateAccountPhone(invite!.id, '+86 131-0013-1000');
    const r = registerPhone('13100131000', { name: '待注册' });
    expect(r.status).toBe('active');
    expect(r.token).toBeTruthy();
  });

  it('still activates a legacy email-only invite when the registrant supplies that email', () => {
    const db = getDb();
    const now = new Date().toISOString();
    db.prepare(`
      INSERT INTO account_invites (
        id, email, phone, name, member_id, role, role_label, department,
        workspace_name, created_at, claimed_by_user_id
      ) VALUES (?, ?, NULL, ?, ?, ?, ?, ?, ?, ?, NULL)
    `).run(
      'invite_legacy',
      'legacy@x.com',
      '旧邀请',
      'fde-lifu',
      'member',
      'FDE 工程师',
      'AI 项目组',
      'FDE 核心交付工作区',
      now,
    );

    const r = registerPhone('13200132000', { name: '旧邀请', email: 'legacy@x.com' });
    expect(r.status).toBe('active');
    expect(r.user.memberId).toBe('fde-lifu');

    const invite = db
      .prepare('SELECT phone, claimed_by_user_id FROM account_invites WHERE id = ?')
      .get('invite_legacy') as { phone: string; claimed_by_user_id: string };
    expect(invite.phone).toBe('13200132000');
    expect(invite.claimed_by_user_id).toBe(r.user.id);
  });

  it('keeps first-run admin bootstrap available when an env passcode is configured', () => {
    const previous = process.env.FDE_ADMIN_PASSCODE;
    process.env.FDE_ADMIN_PASSCODE = 'env-passcode';
    try {
      expect(isBootstrapNeeded()).toBe(true);
      const result = claimAdminBootstrap({
        phone: '13000130000',
        name: '新管理员',
        password: 'admin123',
        deviceLabel: 'test',
      });
      expect(result.user.role).toBe('admin');
      expect(isBootstrapNeeded()).toBe(false);
    } finally {
      if (previous === undefined) delete process.env.FDE_ADMIN_PASSCODE;
      else process.env.FDE_ADMIN_PASSCODE = previous;
    }
  });

  it('bootstraps the admin by phone and reuses a matching pre-existing account', () => {
    const db = getDb();
    db.prepare(`
      INSERT INTO users (
        id, name, email, phone, password_hash, password_salt, role, role_label,
        member_id, department, workspace_name, wecom_bound, title, bio, avatar_color,
        status, created_at
      ) VALUES (?, ?, ?, ?, NULL, NULL, ?, ?, NULL, ?, ?, 0, NULL, NULL, NULL, 'active', ?)
    `).run(
      'user-mingan',
      '明安',
      'mingan@fde-ops.io',
      '13900108821',
      'member',
      'FDE 工程师',
      'AI 项目组',
      'FDE 核心交付工作区',
      new Date().toISOString(),
    );
    const result = claimAdminBootstrap({
      phone: '+86 139-0010-8821',
      name: '明安',
      password: 'admin123',
      email: 'mingan@fde-ops.io',
      deviceLabel: 'test',
    });
    expect(result.user.id).toBe('user-mingan');
    expect(result.user.phone).toBe('13900108821');
    expect(result.user.role).toBe('admin');

    expect(
      authenticateUser({ phone: '13900108821', password: 'admin123', deviceLabel: 'test' }),
    ).not.toHaveProperty('error');
    expect(() =>
      claimAdminBootstrap({
        phone: '13000130000',
        password: 'admin123',
        deviceLabel: 'test',
      }),
    ).toThrow('BOOTSTRAP_LOCKED');
  });

  it('bootstraps a brand-new admin phone without requiring an email', () => {
    const result = claimAdminBootstrap({
      phone: '13000130000',
      name: '新管理员',
      password: 'admin123',
      deviceLabel: 'test',
    });
    expect(result.user.phone).toBe('13000130000');
    expect(result.user.email).toBe('');
    expect(
      authenticateUser({ phone: '13000130000', password: 'admin123', deviceLabel: 'test' }),
    ).not.toHaveProperty('error');
  });
});
