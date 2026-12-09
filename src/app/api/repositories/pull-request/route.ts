import { NextRequest, NextResponse } from 'next/server';
import { getAuthFromRequest } from '@/src/server/auth';
import { getGitHubClient } from '@/src/server/integrations/github/client';
import { recordIssueSyncEvent } from '@/src/server/audit';

export async function POST(req: NextRequest) {
  if (!getAuthFromRequest(req, { requireCsrfCheck: true })) return NextResponse.json({ error: '未登录' }, { status: 401 });
  const client = getGitHubClient(); if (!client) return NextResponse.json({ error: 'GitHub 未配置' }, { status: 503 });
  try { const body = await req.json() as { owner?: string; repo?: string; head?: string; base?: string; title?: string; text?: string };
    if (!body.owner || !body.repo || !body.head || !body.base || !body.title) return NextResponse.json({ error: '缺少 PR 参数' }, { status: 400 });
    const pullRequest = await client.createPullRequest(body.owner, body.repo, body.head, body.base, body.title, body.text || '') as { number?: number; html_url?: string };
    recordIssueSyncEvent({ issueId: body.head, action: 'open_pr', fromStatus: 'pushed_branch', toStatus: 'pr_opened', externalId: String(pullRequest.number ?? ''), externalUrl: pullRequest.html_url });
    return NextResponse.json({ pullRequest });
  } catch (error) { return NextResponse.json({ error: error instanceof Error ? error.message : 'GitHub 请求失败' }, { status: 502 }); }
}
