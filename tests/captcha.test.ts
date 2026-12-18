import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { GET } from '../src/app/api/auth/captcha/route';
import {
  issueCaptchaChallenge,
  verifyCaptchaChallenge,
} from '../src/server/captcha';
import { getDb } from '../src/server/db';

const globalForSqlite = globalThis as typeof globalThis & { __fdeSqliteDb?: unknown };

let tmpDir: string;

beforeEach(() => {
  tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'fde-captcha-test-'));
  process.env.SQLITE_DB_PATH = path.join(tmpDir, 'fde.db');
  globalForSqlite.__fdeSqliteDb = undefined;
});

afterEach(() => {
  globalForSqlite.__fdeSqliteDb = undefined;
  delete process.env.SQLITE_DB_PATH;
  fs.rmSync(tmpDir, { recursive: true, force: true });
});

describe('image captcha', () => {
  it('returns a PNG data URL challenge without exposing the answer', async () => {
    const response = await GET();
    expect(response.status).toBe(200);
    expect(response.headers.get('cache-control')).toBe('no-store');
    const body = (await response.json()) as {
      id: string;
      image: string;
      expiresInSeconds: number;
    };
    expect(body.id).toMatch(/^[0-9a-f]{32}$/);
    expect(body.expiresInSeconds).toBe(300);
    expect(body.image.startsWith('data:image/png;base64,')).toBe(true);
    expect(body.image).toContain('iVBORw0KGgo');
    expect(Object.keys(body).sort()).toEqual(['expiresInSeconds', 'id', 'image']);
  });

  it('verifies only the matching answer and consumes the challenge once', () => {
    const challenge = issueCaptchaChallenge('1357');
    expect(verifyCaptchaChallenge(challenge.id, '1358')).toBe(false);
    expect(verifyCaptchaChallenge(challenge.id, '1357')).toBe(false);
    expect(verifyCaptchaChallenge(challenge.id, '1357')).toBe(false);

    const fresh = issueCaptchaChallenge('2468');
    expect(verifyCaptchaChallenge(fresh.id, ' 2468 ')).toBe(true);
    expect(verifyCaptchaChallenge(fresh.id, '2468')).toBe(false);
    expect(verifyCaptchaChallenge('missing-id', '2468')).toBe(false);
    expect(verifyCaptchaChallenge('', '')).toBe(false);
  });

  it('rejects expired challenges', () => {
    const challenge = issueCaptchaChallenge('0000');
    getDb().prepare('UPDATE captcha_challenges SET expires_at = 0 WHERE id = ?').run(challenge.id);
    expect(verifyCaptchaChallenge(challenge.id, '0000')).toBe(false);
  });

  it('rejects invalid test answer overrides and produces unique ids', () => {
    expect(() => issueCaptchaChallenge('abcd')).toThrow('CAPTCHA_ANSWER_MUST_BE_4_DIGITS');
    const first = issueCaptchaChallenge('1234');
    const second = issueCaptchaChallenge('1234');
    expect(first.id).not.toBe(second.id);
    expect(first.image).not.toBe(second.image);
  });
});
