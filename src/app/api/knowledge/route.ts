import { NextRequest, NextResponse } from 'next/server';
import { getAuthFromRequest } from '@/server/auth';
import { getDb } from '@/server/db';
import { getWorkspaceSnapshot } from '@/server/db';
import { createKnowledgeDocInGitLab, syncKnowledgeFromGitLab } from '@/server/knowledge/knowledgeSync';
import { KNOWLEDGE_LAYER_IDS } from '@/server/knowledge/repository';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  const auth = getAuthFromRequest(req, { requireCsrfCheck: true });
  if (!auth) return NextResponse.json({ error: '未登录' }, { status: 401 });
  if (auth.user.role === 'bp_viewer') {
    return NextResponse.json({ error: '业务方只读账号无权修改知识库' }, { status: 403 });
  }

  let body: { layerId?: unknown; title?: unknown; summary?: unknown; authorMemberId?: unknown };
  try {
    body = (await req.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: '无效的请求载荷' }, { status: 400 });
  }

  const layerId = typeof body?.layerId === 'string' ? body.layerId.trim() : '';
  const title = typeof body?.title === 'string' ? body.title.trim() : '';
  const summary = typeof body?.summary === 'string' ? body.summary.trim() : '';
  if (!layerId || !KNOWLEDGE_LAYER_IDS.includes(layerId as never)) {
    return NextResponse.json({ error: '无效的知识目录' }, { status: 400 });
  }
  if (!title || title.length > 120) {
    return NextResponse.json({ error: '标题不能为空且不超过 120 字' }, { status: 400 });
  }
  if (summary.length > 2000) {
    return NextResponse.json({ error: '摘要不能超过 2000 字' }, { status: 400 });
  }

  const db = getDb();
  const memberId = typeof body?.authorMemberId === 'string' ? body.authorMemberId.trim() : '';
  const row = memberId
    ? (db.prepare('SELECT name FROM members WHERE id = ?').get(memberId) as { name: string } | undefined)
    : (db.prepare('SELECT name FROM members ORDER BY sort_order LIMIT 1').get() as { name: string } | undefined);
  const authorName = row?.name ?? auth.user.name;

  const created = await createKnowledgeDocInGitLab({ layerId, title, summary, authorName });
  if (created.status === 'failed') {
    return NextResponse.json({ error: created.message }, { status: 502 });
  }

  const sync = await syncKnowledgeFromGitLab(db);
  return NextResponse.json({
    ok: true,
    path: created.path,
    url: created.url,
    message: created.message,
    sync,
    workspace: getWorkspaceSnapshot(),
  });
}
