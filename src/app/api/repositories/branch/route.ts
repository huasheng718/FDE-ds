import { NextRequest, NextResponse } from 'next/server';
import { getAuthFromRequest } from '@/src/server/auth';
import { getGitHubClient } from '@/src/server/integrations/github/client';
import { recordIssueSyncEvent } from '@/src/server/audit';

export async function POST(req: NextRequest) {
  if (!getAuthFromRequest(req, { requireCsrfCheck: true })) return NextResponse.json({ error: '未登录' }, { status: 401 });
  const client = getGitHubClient(); if (!client) return NextResponse.json({ error: 'GitHub 未配置' }, { status: 503 });
  try { const body = await req.json() as { owner?: string; repo?: string; branch?: string; sha?: string };
    if (!body.owner || !body.repo || !body.branch || !body.sha) return NextResponse.json({ error: '缺少 owner/repo/branch/sha' }, { status: 400 });
    const branch = await client.createBranch(body.owner, body.repo, body.branch, body.sha);
    recordIssueSyncEvent({ issueId: body.branch, action: 'create_branch', toStatus: 'pushed_branch', externalId: body.branch });
    return NextResponse.json({ branch });
  } catch (error) { return NextResponse.json({ error: error instanceof Error ? error.message : 'GitHub 请求失败' }, { status: 502 }); }
}
