import { NextRequest, NextResponse } from 'next/server';
import { getAuthFromRequest, reviewAccount, updateAccountPhone } from '@/src/server/auth';

export const dynamic = 'force-dynamic';

const ACTIONS = new Set(['approve', 'reject', 'disable', 'restore']);

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const auth = getAuthFromRequest(req, { requireCsrfCheck: true });
  if (!auth) {
    return NextResponse.json({ error: '未登录' }, { status: 401 });
  }
  if (auth.user.role !== 'admin' && auth.user.role !== 'lead') {
    return NextResponse.json({ error: '仅管理员或团队负责人可管理账号' }, { status: 403 });
  }

  const { id } = await context.params;
  let body: { action?: string; phone?: string };
  try {
    body = (await req.json()) as { action?: string; phone?: string };
  } catch {
    return NextResponse.json({ error: '请求格式错误' }, { status: 400 });
  }
  const action = typeof body.action === 'string' ? body.action : '';
  const hasPhone = typeof body.phone === 'string';

  // 管理员补录 / 修改登录手机号
  if (hasPhone && !action) {
    try {
      const accounts = updateAccountPhone(id, body.phone as string);
      return NextResponse.json({ accounts });
    } catch (err) {
      const code = err instanceof Error ? err.message : 'UPDATE_PHONE_ERROR';
      if (code === 'USER_NOT_FOUND') {
        return NextResponse.json({ error: '账号不存在' }, { status: 404 });
      }
      if (code === 'INVALID_PHONE') {
        return NextResponse.json({ error: '请输入有效的手机号' }, { status: 400 });
      }
      if (code === 'PHONE_EXISTS') {
        return NextResponse.json({ error: '该手机号已被其他账号占用' }, { status: 409 });
      }
      return NextResponse.json({ error: '手机号更新失败' }, { status: 500 });
    }
  }

  if (!ACTIONS.has(action)) {
    return NextResponse.json(
      { error: '无效的审批操作' },
      { status: 400 },
    );
  }

  try {
    const accounts = reviewAccount(
      id,
      action as 'approve' | 'reject' | 'disable' | 'restore',
    );
    return NextResponse.json({ accounts });
  } catch (err) {
    const code = err instanceof Error ? err.message : 'REVIEW_ERROR';
    if (code === 'USER_NOT_FOUND') {
      return NextResponse.json({ error: '账号不存在' }, { status: 404 });
    }
    return NextResponse.json({ error: '操作失败' }, { status: 500 });
  }
}
