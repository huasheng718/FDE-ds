import { NextRequest, NextResponse } from 'next/server';
import { getAuthFromRequest } from '@/server/auth';
import { getDb } from '@/server/db';
import { getSyncState } from '@/server/dingtalk/dailyReportSync';
import { runScheduledSync } from '@/server/dingtalk/scheduler';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const auth = getAuthFromRequest(req);
  if (!auth) {
    return NextResponse.json({ error: '未登录' }, { status: 401 });
  }
  const db = getDb();
  return NextResponse.json({ state: getSyncState(db) });
}

export async function POST(req: NextRequest) {
  const auth = getAuthFromRequest(req, { requireCsrfCheck: true });
  if (!auth) {
    return NextResponse.json({ error: '未登录' }, { status: 401 });
  }
  if (auth.user.role !== 'lead' && auth.user.role !== 'admin') {
    return NextResponse.json({ error: '仅负责人或管理员可手动触发钉钉日报同步' }, { status: 403 });
  }
  const result = await runScheduledSync();
  if (!result) {
    return NextResponse.json({ error: '钉钉日报同步正在进行，请稍后再试' }, { status: 409 });
  }
  return NextResponse.json({ state: getSyncState(getDb()), result });
}
