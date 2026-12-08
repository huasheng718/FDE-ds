import { NextRequest, NextResponse } from 'next/server';
import {
  getAuthFromRequest,
  listUserSessions,
  revokeUserSessionById,
} from '@/src/server/auth';

export const dynamic = 'force-dynamic';

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const auth = getAuthFromRequest(req, { requireCsrfCheck: true });
  if (!auth) {
    return NextResponse.json({ error: '未登录' }, { status: 401 });
  }
  const { id } = await context.params;
  const removed = revokeUserSessionById(auth.user.id, id);
  if (!removed) {
    return NextResponse.json({ error: '会话不存在' }, { status: 404 });
  }
  const sessions = listUserSessions(auth.user.id, auth.tokenHash);
  return NextResponse.json({ sessions });
}
