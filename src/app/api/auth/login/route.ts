import { NextRequest, NextResponse } from 'next/server';
import {
  attachSessionCookie,
  authenticateUser,
  isBootstrapNeeded,
  parseDeviceLabel,
} from '@/src/server/auth';
import type { AuthFailureReason } from '@/src/server/auth';

export const dynamic = 'force-dynamic';

const AUTH_ERRORS: Record<AuthFailureReason, string> = {
  INVALID_CREDENTIALS: '手机号或密码错误',
  PENDING_APPROVAL: '账号待管理员审批，请稍后再试',
  ACCOUNT_REJECTED: '注册申请已被拒绝，请联系管理员',
  ACCOUNT_DISABLED: '账号已停用，请联系管理员',
};

export async function POST(req: NextRequest) {
  try {
    if (isBootstrapNeeded()) {
      return NextResponse.json(
        { error: '工作台尚未初始化管理员密码，请先设置管理员密码' },
        { status: 409 },
      );
    }

    const body = (await req.json()) as { phone?: string; password?: string };
    const phone = typeof body.phone === 'string' ? body.phone : '';
    const password = typeof body.password === 'string' ? body.password : '';

    const result = authenticateUser({
      phone,
      password,
      deviceLabel: parseDeviceLabel(req),
    });

    if ('error' in result) {
      return NextResponse.json(
        { error: AUTH_ERRORS[result.error], code: result.error },
        { status: 401 },
      );
    }

    const res = NextResponse.json({
      user: result.user,
      settings: result.settings,
      token: result.token,
    });
    attachSessionCookie(res, result.token, req);
    return res;
  } catch {
    return NextResponse.json({ error: '登录请求异常' }, { status: 400 });
  }
}
