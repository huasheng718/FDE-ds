export const LOGIN_FAILURE_WINDOW_MS = 15 * 60 * 1000;
export const LOGIN_PAIR_LIMIT = 5;
export const LOGIN_IP_LIMIT = 20;

interface AttemptEntry {
  failures: number;
  resetAt: number;
}

const attempts = new Map<string, AttemptEntry>();
const MAX_ENTRIES = 5000;

function prune(now: number): void {
  if (attempts.size < MAX_ENTRIES) return;
  for (const [key, entry] of attempts) {
    if (entry.resetAt <= now) attempts.delete(key);
  }
  while (attempts.size >= MAX_ENTRIES) {
    const firstKey = attempts.keys().next().value;
    if (!firstKey) break;
    attempts.delete(firstKey);
  }
}

function activeEntry(key: string, now: number): AttemptEntry | null {
  const entry = attempts.get(key);
  if (!entry) return null;
  if (entry.resetAt <= now) {
    attempts.delete(key);
    return null;
  }
  return entry;
}

function pairKey(ip: string, phone: string): string {
  return `pair:${ip}:${phone}`;
}

function ipKey(ip: string): string {
  return `ip:${ip}`;
}

export function getLoginRateLimit(
  ip: string,
  phone: string,
  now = Date.now(),
): { retryAfterSeconds: number } | null {
  const pair = activeEntry(pairKey(ip, phone), now);
  const byIp = activeEntry(ipKey(ip), now);
  const pairBlocked = Boolean(pair && pair.failures >= LOGIN_PAIR_LIMIT);
  const ipBlocked = Boolean(byIp && byIp.failures >= LOGIN_IP_LIMIT);
  if (!pairBlocked && !ipBlocked) return null;
  const resetAt = Math.max(
    pairBlocked && pair ? pair.resetAt : 0,
    ipBlocked && byIp ? byIp.resetAt : 0,
  );
  return { retryAfterSeconds: Math.max(1, Math.ceil((resetAt - now) / 1000)) };
}

export function recordLoginFailure(
  ip: string,
  phone: string,
  now = Date.now(),
): void {
  prune(now);
  for (const key of [pairKey(ip, phone), ipKey(ip)]) {
    const existing = activeEntry(key, now);
    if (existing) {
      existing.failures += 1;
    } else {
      attempts.set(key, {
        failures: 1,
        resetAt: now + LOGIN_FAILURE_WINDOW_MS,
      });
    }
  }
}

export function clearLoginFailures(ip: string, phone: string): void {
  attempts.delete(pairKey(ip, phone));
}

export function resetLoginRateLimits(): void {
  attempts.clear();
}
