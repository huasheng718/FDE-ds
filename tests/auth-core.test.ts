import { describe, expect, it } from 'vitest';
import { buildSessionCookieAttributes, hashPassword, hashSessionToken, parseDeviceLabelFromUserAgent, resolveCookieSecure, verifyPasswordHash } from '../src/server/authCore';

describe('auth core', () => {
  it('hashes and verifies passwords with a stable supplied salt', () => { const hashed = hashPassword('secret', 'salt'); expect(verifyPasswordHash('secret', hashed.salt, hashed.hash)).toBe(true); expect(verifyPasswordHash('wrong', hashed.salt, hashed.hash)).toBe(false); });
  it('hashes session tokens deterministically', () => { expect(hashSessionToken('token')).toBe(hashSessionToken('token')); });
  it('resolves secure cookie modes explicitly', () => { expect(resolveCookieSecure('true', false)).toBe(true); expect(resolveCookieSecure('false', true)).toBe(false); expect(resolveCookieSecure('auto', true)).toBe(true); expect(resolveCookieSecure('auto', false)).toBe(false); expect(buildSessionCookieAttributes(false, 10)).toContain('SameSite=Lax'); });
  it('detects browser labels', () => { expect(parseDeviceLabelFromUserAgent('Firefox')).toContain('Firefox'); expect(parseDeviceLabelFromUserAgent('')).toBe('Web 浏览器会话'); });
});
