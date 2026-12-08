import { NextRequest, NextResponse } from 'next/server';
import {
  clearSessionCookie,
  getAuthFromRequest,
  revokeSessionByHash,
} from '@/src/server/auth';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  const auth = getAuthFromRequest(req, { requireCsrfCheck: true });
  if (auth) {
    revokeSessionByHash(auth.tokenHash);
  }
  const res = NextResponse.json({ ok: true });
  clearSessionCookie(res, req);
  return res;
}
