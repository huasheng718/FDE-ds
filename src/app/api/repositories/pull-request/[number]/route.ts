import { NextRequest, NextResponse } from 'next/server';
import { getAuthFromRequest } from '@/src/server/auth';
import { getGitHubClient } from '@/src/server/integrations/github/client';

export async function GET(req: NextRequest, context: { params: Promise<{ number: string }> }) {
  if (!getAuthFromRequest(req)) return NextResponse.json({ error: '未登录' }, { status: 401 }); const client = getGitHubClient(); if (!client) return NextResponse.json({ error: 'GitHub 未配置' }, { status: 503 });
  const p = await context.params; const owner = req.nextUrl.searchParams.get('owner'); const repo = req.nextUrl.searchParams.get('repo'); const number = Number(p.number); if (!owner || !repo || !Number.isInteger(number)) return NextResponse.json({ error: '参数无效' }, { status: 400 });
  try { return NextResponse.json({ pullRequest: await client.getPullRequest(owner, repo, number) }); } catch (error) { return NextResponse.json({ error: error instanceof Error ? error.message : 'GitHub 请求失败' }, { status: 502 }); }
}
