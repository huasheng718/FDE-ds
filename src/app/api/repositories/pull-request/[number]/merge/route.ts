import { NextRequest, NextResponse } from 'next/server';
import { getAuthFromRequest } from '@/src/server/auth';
import { getGitHubClient } from '@/src/server/integrations/github/client';

export async function POST(req: NextRequest, context: { params: Promise<{ number: string }> }) {
  const auth = getAuthFromRequest(req, { requireCsrfCheck: true }); if (!auth) return NextResponse.json({ error: '未登录' }, { status: 401 }); if (!['lead', 'admin'].includes(auth.user.role)) return NextResponse.json({ error: '仅负责人或管理员可合并 PR' }, { status: 403 });
  const client = getGitHubClient(); if (!client) return NextResponse.json({ error: 'GitHub 未配置' }, { status: 503 }); const p = await context.params; const owner = req.nextUrl.searchParams.get('owner'); const repo = req.nextUrl.searchParams.get('repo'); const number = Number(p.number); if (!owner || !repo || !Number.isInteger(number)) return NextResponse.json({ error: '参数无效' }, { status: 400 });
  try { return NextResponse.json({ merge: await client.mergePullRequest(owner, repo, number) }); } catch (error) { return NextResponse.json({ error: error instanceof Error ? error.message : 'GitHub 请求失败' }, { status: 502 }); }
}
