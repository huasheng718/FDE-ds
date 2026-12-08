import { NextRequest, NextResponse } from 'next/server';
import {
  getAuthFromRequest,
  listUserSessions,
  revokeOtherUserSessions,
} from '@/src/server/auth';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const auth = getAuthFromRequest(req);
  if (!auth) {
    return NextResponse.json({ error: '未登录' }, { status: 401 });
  }
  const sessions = listUserSessions(auth.user.id, auth.tokenHash);
  return NextResponse.json({ sessions });
}

export async function DELETE(req: NextRequest) {
  const auth = getAuthFromRequest(req, { requireCsrfCheck: true });
  if (!auth) {
    return NextResponse.json({ error: '未登录' }, { status: 401 });
  }
  revokeOtherUserSessions(auth.user.id, auth.tokenHash);
  const sessions = listUserSessions(auth.user.id, auth.tokenHash);
  return NextResponse.json({ sessions });
}
