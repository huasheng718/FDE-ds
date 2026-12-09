import { NextRequest, NextResponse } from 'next/server';
import { getAuthFromRequest } from '@/src/server/auth';
import { getGitHubClient } from '@/src/server/integrations/github/client';
import { recordIssueSyncEvent } from '@/src/server/audit';

export async function POST(req: NextRequest) {
  if (!getAuthFromRequest(req, { requireCsrfCheck: true })) return NextResponse.json({ error: '未登录' }, { status: 401 });
  const client = getGitHubClient(); if (!client) return NextResponse.json({ error: 'GitHub 未配置' }, { status: 503 });
  try { const body = await req.json() as { owner?: string; repo?: string; path?: string; message?: string; content?: string; branch?: string; sha?: string };
    if (!body.owner || !body.repo || !body.path || !body.message || body.content === undefined || !body.branch) return NextResponse.json({ error: '缺少 commit 参数' }, { status: 400 });
    const commit = await client.putContent(body.owner, body.repo, body.path, body.message, body.content, body.branch, body.sha) as { commit?: { sha?: string } };
    recordIssueSyncEvent({ issueId: body.branch, action: 'commit', toStatus: 'pushed_branch', externalId: commit.commit?.sha });
    return NextResponse.json({ commit });
  } catch (error) { return NextResponse.json({ error: error instanceof Error ? error.message : 'GitHub 请求失败' }, { status: 502 }); }
}
