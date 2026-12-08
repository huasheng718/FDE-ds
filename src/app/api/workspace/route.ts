import { NextRequest, NextResponse } from 'next/server';
import { getAuthFromRequest, getUserSettings } from '@/src/server/auth';
import { getWorkspaceSnapshot } from '@/src/server/db';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const auth = getAuthFromRequest(req);
  if (!auth) {
    return NextResponse.json({ error: '未登录' }, { status: 401 });
  }

  const workspace = getWorkspaceSnapshot();
  const settings = getUserSettings(auth.user.id);
  return NextResponse.json({
    user: auth.user,
    settings,
    workspace,
  });
}
