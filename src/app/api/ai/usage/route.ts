import { NextRequest, NextResponse } from 'next/server';
import { getAuthFromRequest } from '@/src/server/auth';
import { listAiUsage, summarizeAiUsage } from '@/src/server/ai/usageQuery';

export async function GET(req: NextRequest) {
  const auth = getAuthFromRequest(req); if (!auth) return NextResponse.json({ error: '未登录' }, { status: 401 }); if (!['lead', 'admin'].includes(auth.user.role)) return NextResponse.json({ error: '无权限' }, { status: 403 });
  return NextResponse.json({ summary: summarizeAiUsage(), usage: listAiUsage(100) });
}
