import { NextRequest, NextResponse } from 'next/server';
import { getAuthFromRequest } from '@/server/auth';
import { getDb } from '@/server/db';

export const dynamic = 'force-dynamic';

/** 更新成员的 GitLab 账号映射，用于把仓库提交作者解析为文档贡献人。 */
export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const auth = getAuthFromRequest(req, { requireCsrfCheck: true });
  if (!auth) return NextResponse.json({ error: '未登录' }, { status: 401 });
  if (auth.user.role !== 'admin' && auth.user.role !== 'lead') {
    return NextResponse.json({ error: '仅管理员或团队负责人可维护 GitLab 账号映射' }, { status: 403 });
  }

  const { id } = await context.params;
  let body: { gitlabUsername?: unknown };
  try {
    body = (await req.json()) as { gitlabUsername?: unknown };
  } catch {
    return NextResponse.json({ error: '请求格式错误' }, { status: 400 });
  }
  const raw = typeof body?.gitlabUsername === 'string' ? body.gitlabUsername.trim() : '';
  const username = raw.replace(/^@/, '');
  if (username.length > 100 || !/^[A-Za-z0-9._-]*$/.test(username)) {
    return NextResponse.json({ error: 'GitLab 账号仅支持字母、数字、点、下划线和连字符' }, { status: 400 });
  }

  const db = getDb();
  const member = db.prepare('SELECT id FROM members WHERE id = ?').get(id) as { id: string } | undefined;
  if (!member) return NextResponse.json({ error: '成员不存在' }, { status: 404 });

  if (username) {
    const duplicate = db
      .prepare('SELECT id FROM members WHERE gitlab_username = ? COLLATE NOCASE AND id <> ?')
      .get(username, id) as { id: string } | undefined;
    if (duplicate) {
      return NextResponse.json({ error: '该 GitLab 账号已映射到其他成员' }, { status: 409 });
    }
  }

  db.prepare('UPDATE members SET gitlab_username = ? WHERE id = ?').run(username || null, id);
  return NextResponse.json({ ok: true, memberId: id, gitlabUsername: username || null });
}
