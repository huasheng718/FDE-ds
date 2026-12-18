import { beforeEach, describe, expect, it } from 'vitest';
import {
  clearLoginFailures,
  getLoginRateLimit,
  LOGIN_FAILURE_WINDOW_MS,
  LOGIN_IP_LIMIT,
  LOGIN_PAIR_LIMIT,
  recordLoginFailure,
  resetLoginRateLimits,
} from '../src/server/loginRateLimit';

describe('login rate limit', () => {
  beforeEach(() => resetLoginRateLimits());

  it('blocks the same IP + phone after repeated failures and can be cleared', () => {
    const now = 1_000_000;
    for (let i = 0; i < LOGIN_PAIR_LIMIT; i += 1) {
      recordLoginFailure('203.0.113.1', '13800138000', now + i);
    }
    const blocked = getLoginRateLimit('203.0.113.1', '13800138000', now + 10);
    expect(blocked?.retryAfterSeconds).toBeGreaterThan(0);
    expect(getLoginRateLimit('203.0.113.2', '13800138000', now + 10)).toBeNull();
    clearLoginFailures('203.0.113.1', '13800138000');
    expect(getLoginRateLimit('203.0.113.1', '13800138000', now + 10)).toBeNull();
  });

  it('blocks an IP spreading failures across many phones', () => {
    const now = 2_000_000;
    for (let i = 0; i < LOGIN_IP_LIMIT; i += 1) {
      recordLoginFailure('203.0.113.9', `1380013${String(i).padStart(4, '0')}`, now + i);
    }
    expect(getLoginRateLimit('203.0.113.9', 'other-phone', now + 30)).not.toBeNull();
    expect(getLoginRateLimit('203.0.113.10', 'other-phone', now + 30)).toBeNull();
  });

  it('expires failures after the window', () => {
    const now = 3_000_000;
    for (let i = 0; i < LOGIN_PAIR_LIMIT; i += 1) {
      recordLoginFailure('203.0.113.3', '13800138000', now);
    }
    expect(getLoginRateLimit('203.0.113.3', '13800138000', now + LOGIN_FAILURE_WINDOW_MS)).toBeNull();
  });
});
