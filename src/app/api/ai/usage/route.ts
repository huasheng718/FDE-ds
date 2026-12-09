import { NextRequest, NextResponse } from 'next/server';
import { getAuthFromRequest } from '@/src/server/auth';
import { getAiUsageSnapshot } from '@/src/server/ai/usage';

export async function GET(req: NextRequest) {
  const auth = getAuthFromRequest(req); if (!auth) return NextResponse.json({ error: '未登录' }, { status: 401 }); if (!['lead', 'admin'].includes(auth.user.role)) return NextResponse.json({ error: '无权限' }, { status: 403 });
  return NextResponse.json({ usage: getAiUsageSnapshot() });
}
