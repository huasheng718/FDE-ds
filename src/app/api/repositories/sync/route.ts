import { NextRequest, NextResponse } from 'next/server';
import { getAuthFromRequest } from '@/src/server/auth';
import { getGitHubClient } from '@/src/server/integrations/github/client';
import { parseGitHubRepositoryUrl } from '@/src/server/integrations/github/repository';
import { recordIssueSyncEvent } from '@/src/server/db';
import { recordIssueSyncEvent } from '@/src/server/db';

type SyncBody = { repoUrl?: string; sourceSha?: string; featureBranch?: string; targetBranch?: string; filePath?: string; patch?: string; commitMessage?: string; title?: string; description?: string };

export async function POST(req: NextRequest) {
  if (!getAuthFromRequest(req, { requireCsrfCheck: true })) return NextResponse.json({ error: '未登录' }, { status: 401 });
  const client = getGitHubClient(); if (!client) return NextResponse.json({ error: 'GitHub 未配置' }, { status: 503 });
  try {
    const body = await req.json() as SyncBody; const parsed = body.repoUrl ? parseGitHubRepositoryUrl(body.repoUrl) : null;
    if (!parsed || !body.sourceSha || !body.featureBranch || !body.targetBranch || !body.filePath || body.patch === undefined) return NextResponse.json({ error: '缺少仓库、分支、文件或 patch 参数' }, { status: 400 });
    const { owner, repo } = parsed;
    try { await client.getBranch(owner, repo, body.featureBranch); } catch { await client.createBranch(owner, repo, body.featureBranch, body.sourceSha); }
    const commit = await client.putContent(owner, repo, body.filePath, body.commitMessage || `feat: update ${body.filePath}`, body.patch, body.featureBranch);
    const pullRequest = await client.createPullRequest(owner, repo, body.featureBranch, body.targetBranch, body.title || 'FDE workspace change', body.description || 'Created by FDE workspace.');
    recordIssueSyncEvent({ issueId: body.title || 'unbound-issue', action: 'sync', toStatus: 'pr_opened', externalId: String((pullRequest as { number?: number }).number ?? ''), externalUrl: String((pullRequest as { html_url?: string }).html_url ?? '') });
    return NextResponse.json({ owner, repo, branch: body.featureBranch, commit, pullRequest });
  } catch (error) { return NextResponse.json({ error: error instanceof Error ? error.message : 'GitHub 同步失败' }, { status: 502 }); }
}
