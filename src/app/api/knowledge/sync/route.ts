import { NextRequest, NextResponse } from 'next/server';
import { getAuthFromRequest } from '@/server/auth';
import { getDb } from '@/server/db';
import { getKnowledgeSyncState, syncKnowledgeFromGitLab } from '@/server/knowledge/knowledgeSync';
import { isGitLabKnowledgeConfigured } from '@/server/knowledge/gitlabClient';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const auth = getAuthFromRequest(req);
  if (!auth) return NextResponse.json({ error: '未登录' }, { status: 401 });
  const db = getDb();
  return NextResponse.json({
    state: getKnowledgeSyncState(db),
    configured: isGitLabKnowledgeConfigured(),
    repository: process.env.GITLAB_KNOWLEDGE_PROJECT || 'ai/fde-agent',
  });
}

export async function POST(req: NextRequest) {
  const auth = getAuthFromRequest(req, { requireCsrfCheck: true });
  if (!auth) return NextResponse.json({ error: '未登录' }, { status: 401 });
  if (auth.user.role !== 'lead' && auth.user.role !== 'admin') {
    return NextResponse.json({ error: '仅负责人或管理员可同步知识库' }, { status: 403 });
  }
  const db = getDb();
  const result = await syncKnowledgeFromGitLab(db);
  if (result.status === 'failed') {
    return NextResponse.json({ state: getKnowledgeSyncState(db), result }, { status: 502 });
  }
  return NextResponse.json({ state: getKnowledgeSyncState(db), result });
}
