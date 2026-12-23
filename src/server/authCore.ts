import crypto from 'node:crypto';

export function hashPassword(password: string, existingSalt?: string): { salt: string; hash: string } {
  const salt = existingSalt ?? crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return { salt, hash };
}

export function verifyPasswordHash(password: string, salt: string | null, expectedHash: string | null): boolean {
  if (!salt || !expectedHash) return false;
  const computed = crypto.scryptSync(password, salt, 64);
  const expectedBuf = Buffer.from(expectedHash, 'hex');
  if (computed.length !== expectedBuf.length) return false;
  return crypto.timingSafeEqual(computed, expectedBuf);
}

export function hashSessionToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

export function resolveCookieSecure(mode: string, isHttps: boolean): boolean {
  const normalized = (mode || 'auto').trim().toLowerCase();
  return normalized === 'true' || (normalized !== 'false' && isHttps);
}

export function buildSessionCookieAttributes(secure: boolean, maxAgeSeconds: number): string[] {
  return ['Path=/', `Max-Age=${maxAgeSeconds}`, 'HttpOnly', ...(secure ? ['Secure', 'SameSite=None'] : ['SameSite=Lax'])];
}

export function parseDeviceLabelFromUserAgent(userAgent: string): string {
  if (userAgent.includes('Chrome')) return 'Chrome · Web 工作台';
  if (userAgent.includes('Safari')) return 'Safari · Web 工作台';
  if (userAgent.includes('Firefox')) return 'Firefox · Web 工作台';
  return 'Web 浏览器会话';
}
