import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import os from 'node:os';
import path from 'node:path';
import fs from 'node:fs';
import { NextRequest } from 'next/server';
import { POST as bootstrapPost } from '../src/app/api/auth/bootstrap/route';
import { POST as loginPost } from '../src/app/api/auth/login/route';
import { POST as registerPost } from '../src/app/api/auth/register/route';
import { GET as accountsGet, POST as accountsPost } from '../src/app/api/auth/accounts/route';
import { PATCH as accountPatch } from '../src/app/api/auth/accounts/[id]/route';
import { GET as sessionGet } from '../src/app/api/auth/session/route';
import { resetLoginRateLimits } from '../src/server/loginRateLimit';
import { issueCaptchaChallenge } from '../src/server/captcha';

const globalForSqlite = globalThis as typeof globalThis & { __fdeSqliteDb?: unknown };

let tmpDir: string;

beforeEach(() => {
  resetLoginRateLimits();
  tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'fde-auth-routes-'));
  process.env.SQLITE_DB_PATH = path.join(tmpDir, 'fde.db');
  globalForSqlite.__fdeSqliteDb = undefined;
});

afterEach(() => {
  globalForSqlite.__fdeSqliteDb = undefined;
  delete process.env.SQLITE_DB_PATH;
  fs.rmSync(tmpDir, { recursive: true, force: true });
});

function postJson(url: string, body: unknown, headers: Record<string, string> = {}) {
  return new NextRequest(url, {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...headers },
    body: JSON.stringify(body),
  });
}

function patchJson(url: string, body: unknown, headers: Record<string, string> = {}) {
  return new NextRequest(url, {
    method: 'PATCH',
    headers: { 'content-type': 'application/json', ...headers },
    body: JSON.stringify(body),
  });
}

function loginWithCaptcha(body: Record<string, unknown>, headers: Record<string, string> = {}) {
  const challenge = issueCaptchaChallenge('2468');
  return loginPost(
    postJson(
      'http://localhost/api/auth/login',
      { ...body, captchaId: challenge.id, captchaCode: '2468' },
      headers,
    ),
  );
}

const ctx = (id: string) => ({ params: Promise.resolve({ id }) });

describe('phone auth API routes', () => {
  it('runs bootstrap -> pending register -> admin pre-register -> auto activate -> approve -> disable', async () => {
    // 1. 手机号 bootstrap
    const bootRes = await bootstrapPost(
      postJson('http://localhost/api/auth/bootstrap', {
        phone: '+86 130-0013-0000',
        email: 'admin@x.com',
        name: '管理员',
        password: 'admin123',
      }),
    );
    expect(bootRes.status).toBe(200);
    const boot = (await bootRes.json()) as {
      user: { phone: string; role: string };
      token: string;
    };
    expect(boot.user.phone).toBe('13000130000');
    expect(boot.user.role).toBe('admin');
    expect(bootRes.headers.get('set-cookie')).toContain('fde_session=');
    const adminAuth = { authorization: `Bearer ${boot.token}` };

    // 2. 未登记手机号注册为 pending，不下发 token / cookie
    const pendingRes = await registerPost(
      postJson('http://localhost/api/auth/register', {
        name: '张三',
        phone: '13800138000',
        password: 'secret1',
        department: 'AI 项目组',
        role: 'member',
        workspaceName: 'FDE 核心交付工作区',
      }),
    );
    expect(pendingRes.status).toBe(200);
    const pending = (await pendingRes.json()) as {
      pending: boolean;
      token?: string;
      user: { id: string; phone: string };
    };
    expect(pending.pending).toBe(true);
    expect(pending.token).toBeUndefined();
    expect(pendingRes.headers.get('set-cookie')).toBeNull();
    expect(pending.user.phone).toBe('13800138000');

    // 3. pending 账号不能登录
    const pendingLogin = await loginWithCaptcha({
      phone: '+86 13800138000',
      password: 'secret1',
    });
    expect(pendingLogin.status).toBe(401);
    expect((await pendingLogin.json()) as { code: string }).toMatchObject({
      code: 'PENDING_APPROVAL',
    });

    // 4. 管理员预登记手机号
    const preRes = await accountsPost(
      postJson('http://localhost/api/auth/accounts', { phone: '13900139000', name: '李四' }, adminAuth),
    );
    expect(preRes.status).toBe(200);
    const pre = (await preRes.json()) as {
      accounts: Array<{ kind: string; phone?: string }>;
    };
    expect(pre.accounts.some((a) => a.kind === 'invite' && a.phone === '13900139000')).toBe(true);

    // 5. 预登记手机号注册自动激活并下发会话
    const activeRes = await registerPost(
      postJson('http://localhost/api/auth/register', {
        name: '李四',
        phone: '13900139000',
        password: 'secret1',
        department: 'AI 项目组',
        role: 'member',
        workspaceName: 'FDE 核心交付工作区',
      }),
    );
    expect(activeRes.status).toBe(200);
    const active = (await activeRes.json()) as {
      pending: boolean;
      token: string;
      user: { phone: string };
    };
    expect(active.pending).toBe(false);
    expect(active.token).toBeTruthy();
    expect(activeRes.headers.get('set-cookie')).toContain('fde_session=');
    expect(active.user.phone).toBe('13900139000');

    // 6. 管理员补录手机号
    const accountsRes = await accountsGet(
      new NextRequest('http://localhost/api/auth/accounts', { headers: adminAuth }),
    );
    expect(accountsRes.status).toBe(200);
    const accounts = (await accountsRes.json()) as {
      accounts: Array<{ id: string; kind: string; phone?: string }>;
    };
    expect(accounts.accounts.find((a) => a.phone === '13900139000')).toBeTruthy();

    const backfillRes = await accountPatch(
      patchJson('http://localhost/api/auth/accounts/' + pending.user.id, {
        phone: '+86 137-0013-7000',
      }, adminAuth),
      ctx(pending.user.id) as never,
    );
    expect(backfillRes.status).toBe(200);
    const backfilled = (await backfillRes.json()) as {
      accounts: Array<{ id: string; phone?: string }>;
    };
    expect(backfilled.accounts.find((a) => a.id === pending.user.id)?.phone).toBe('13700137000');

    // 7. 旧手机号失效，新手机号仍为 pending
    expect(
      (
        await loginWithCaptcha({
          phone: '13800138000',
          password: 'secret1',
        })
      ).status,
    ).toBe(401);
    const stillPending = await loginWithCaptcha({
      phone: '13700137000',
      password: 'secret1',
    });
    expect(stillPending.status).toBe(401);
    expect((await stillPending.json()) as { code: string }).toMatchObject({
      code: 'PENDING_APPROVAL',
    });

    // 8. 管理员批准后用新手机号登录
    const approveRes = await accountPatch(
      patchJson('http://localhost/api/auth/accounts/' + pending.user.id, { action: 'approve' }, adminAuth),
      ctx(pending.user.id) as never,
    );
    expect(approveRes.status).toBe(200);
    const loginRes = await loginWithCaptcha({
      phone: '13700137000',
      password: 'secret1',
    });
    expect(loginRes.status).toBe(200);
    const login = (await loginRes.json()) as { token: string };
    expect(login.token).toBeTruthy();

    // 9. 停用立即撤销会话
    const disableRes = await accountPatch(
      patchJson('http://localhost/api/auth/accounts/' + pending.user.id, { action: 'disable' }, adminAuth),
      ctx(pending.user.id) as never,
    );
    expect(disableRes.status).toBe(200);
    const sessionRes = await sessionGet(
      new NextRequest('http://localhost/api/auth/session', {
        headers: { authorization: `Bearer ${login.token}` },
      }),
    );
    expect((await sessionRes.json()) as { authenticated: boolean }).toMatchObject({
      authenticated: false,
    });
    const disabledLogin = await loginWithCaptcha({
      phone: '13700137000',
      password: 'secret1',
    });
    expect(disabledLogin.status).toBe(401);
    expect((await disabledLogin.json()) as { code: string }).toMatchObject({
      code: 'ACCOUNT_DISABLED',
    });
  });

  it('rate limits repeated failed logins and returns Retry-After', async () => {
    await bootstrapPost(
      postJson('http://localhost/api/auth/bootstrap', {
        phone: '13000130000',
        password: 'admin123',
      }),
    );
    const headers = { 'x-forwarded-for': '203.0.113.10' };
    for (let attempt = 0; attempt < 5; attempt += 1) {
      const response = await loginWithCaptcha(
        { phone: '13000130000', password: 'wrong-password' },
        headers,
      );
      expect(response.status).toBe(401);
    }
    const blocked = await loginWithCaptcha(
      { phone: '13000130000', password: 'admin123' },
      headers,
    );
    expect(blocked.status).toBe(429);
    expect(Number(blocked.headers.get('retry-after'))).toBeGreaterThan(0);
    expect(await blocked.json()).toMatchObject({
      error: '登录尝试过于频繁，请稍后再试',
    });
    const otherIp = await loginWithCaptcha(
      { phone: '13000130000', password: 'admin123' },
      { 'x-forwarded-for': '203.0.113.11' },
    );
    expect(otherIp.status).toBe(200);
  });

  it('requires a valid one-time image captcha for login', async () => {
    await bootstrapPost(
      postJson('http://localhost/api/auth/bootstrap', {
        phone: '13000130000',
        password: 'admin123',
      }),
    );
    const missing = await loginPost(
      postJson('http://localhost/api/auth/login', {
        phone: '13000130000',
        password: 'admin123',
      }),
    );
    expect(missing.status).toBe(400);
    expect(await missing.json()).toMatchObject({ code: 'CAPTCHA_INVALID' });

    const challenge = issueCaptchaChallenge('1357');
    const wrong = await loginPost(
      postJson('http://localhost/api/auth/login', {
        phone: '13000130000',
        password: 'admin123',
        captchaId: challenge.id,
        captchaCode: '0000',
      }),
    );
    expect(wrong.status).toBe(400);
    const replay = await loginPost(
      postJson('http://localhost/api/auth/login', {
        phone: '13000130000',
        password: 'admin123',
        captchaId: challenge.id,
        captchaCode: '1357',
      }),
    );
    expect(replay.status).toBe(400);

    const fresh = issueCaptchaChallenge('1357');
    const good = await loginPost(
      postJson('http://localhost/api/auth/login', {
        phone: '13000130000',
        password: 'admin123',
        captchaId: fresh.id,
        captchaCode: '1357',
      }),
    );
    expect(good.status).toBe(200);
  });

  it('does not expose a team directory before login', async () => {
    const response = await sessionGet(new NextRequest('http://localhost/api/auth/session'));
    expect(response.status).toBe(200);
    const body = (await response.json()) as Record<string, unknown>;
    expect(body).toMatchObject({ authenticated: false });
    expect(body).not.toHaveProperty('directory');
  });

  it('returns clear validation errors for phone-only credentials', async () => {
    await bootstrapPost(
      postJson('http://localhost/api/auth/bootstrap', {
        phone: '13000130000',
        password: 'admin123',
      }),
    );

    const badPhone = await registerPost(
      postJson('http://localhost/api/auth/register', {
        name: '张三',
        phone: '12345678901',
        password: 'secret1',
        department: '',
        role: 'member',
        workspaceName: '',
      }),
    );
    expect(badPhone.status).toBe(400);

    const dupPhone = await registerPost(
      postJson('http://localhost/api/auth/register', {
        name: '张三',
        phone: '13800138000',
        password: 'secret1',
        department: '',
        role: 'member',
        workspaceName: '',
      }),
    );
    expect(dupPhone.status).toBe(200);
    const dupAgain = await registerPost(
      postJson('http://localhost/api/auth/register', {
        name: '张三二',
        phone: '+86 13800138000',
        password: 'secret1',
        department: '',
        role: 'member',
        workspaceName: '',
      }),
    );
    expect(dupAgain.status).toBe(409);
  });
});
