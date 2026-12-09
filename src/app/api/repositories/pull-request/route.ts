import { NextRequest, NextResponse } from 'next/server';
import { getAuthFromRequest } from '@/src/server/auth';
import { getGitHubClient } from '@/src/server/integrations/github/client';

export async function POST(req: NextRequest) {
  if (!getAuthFromRequest(req, { requireCsrfCheck: true })) return NextResponse.json({ error: '未登录' }, { status: 401 });
  const client = getGitHubClient(); if (!client) return NextResponse.json({ error: 'GitHub 未配置' }, { status: 503 });
  try { const body = await req.json() as { owner?: string; repo?: string; head?: string; base?: string; title?: string; text?: string };
    if (!body.owner || !body.repo || !body.head || !body.base || !body.title) return NextResponse.json({ error: '缺少 PR 参数' }, { status: 400 });
    return NextResponse.json({ pullRequest: await client.createPullRequest(body.owner, body.repo, body.head, body.base, body.title, body.text || '') });
  } catch (error) { return NextResponse.json({ error: error instanceof Error ? error.message : 'GitHub 请求失败' }, { status: 502 }); }
}
