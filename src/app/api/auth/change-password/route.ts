import { NextRequest, NextResponse } from 'next/server';
import { changeUserPassword, getAuthFromRequest } from '@/src/server/auth';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  const auth = getAuthFromRequest(req, { requireCsrfCheck: true });
  if (!auth) {
    return NextResponse.json({ error: '未登录' }, { status: 401 });
  }

  try {
    const body = (await req.json()) as {
      oldPassword?: string;
      newPassword?: string;
    };
    const oldPassword = typeof body.oldPassword === 'string' ? body.oldPassword : '';
    const newPassword = typeof body.newPassword === 'string' ? body.newPassword : '';

    const res = changeUserPassword(auth.user.id, oldPassword, newPassword);
    if (!res.ok) {
      return NextResponse.json({ error: res.error ?? '修改密码失败' }, { status: 400 });
    }
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: '请求格式错误' }, { status: 400 });
  }
}
