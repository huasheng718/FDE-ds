import { afterEach, describe, expect, it, vi } from 'vitest';
import { NextRequest, NextResponse } from 'next/server';
import { attachSessionCookie, clearSessionCookie } from '../src/server/auth';
afterEach(() => vi.unstubAllEnvs());
describe('session cookie response headers', () => {
  it.each(['http:', 'https:'])('clears %s session with exactly one immediate expiry', protocol => {
    vi.stubEnv('FDE_COOKIE_SECURE', 'auto');
    const request = new NextRequest(protocol + '//localhost/api/auth/logout');
    const response = NextResponse.json({ ok: true });
    clearSessionCookie(response, request);
    const cookie = response.headers.get('set-cookie') || '';
    expect(cookie.match(/Max-Age=/g)).toHaveLength(1);
    expect(cookie).toContain('Max-Age=0');
    expect(cookie).toContain('Path=/');
    expect(cookie.includes('Secure')).toBe(protocol === 'https:');
  });
  it('keeps the seven-day lifespan when attaching, not clearing', () => {
    vi.stubEnv('FDE_COOKIE_SECURE', 'auto');
    const request = new NextRequest('http://localhost/api/auth/login');
    const response = NextResponse.json({ ok: true });
    attachSessionCookie(response, 'test-token', request);
    expect(response.headers.get('set-cookie')).toContain('Max-Age=604800');
  });
});
