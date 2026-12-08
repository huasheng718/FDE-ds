import { NextRequest, NextResponse } from 'next/server';
import { getAuthFromRequest } from '@/src/server/auth';
import { resetWorkspaceInDb } from '@/src/server/db';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  const auth = getAuthFromRequest(req, { requireCsrfCheck: true });
  if (!auth) {
    return NextResponse.json({ error: '未登录' }, { status: 401 });
  }
  if (auth.user.role !== 'admin' && auth.user.role !== 'lead') {
    return NextResponse.json(
      { error: '仅管理员或团队负责人可重置工作区数据' },
      { status: 403 },
    );
  }

  const workspace = resetWorkspaceInDb();
  return NextResponse.json({ ok: true, workspace });
}
