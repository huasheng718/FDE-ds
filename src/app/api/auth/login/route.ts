import { NextRequest, NextResponse } from 'next/server';
import {
  attachSessionCookie,
  authenticateUser,
  isBootstrapNeeded,
  parseDeviceLabel,
} from '@/src/server/auth';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  try {
    if (isBootstrapNeeded()) {
      return NextResponse.json(
        { error: '工作台尚未初始化管理员密码，请先设置管理员密码' },
        { status: 409 },
      );
    }

    const body = (await req.json()) as { email?: string; password?: string };
    const email = typeof body.email === 'string' ? body.email : '';
    const password = typeof body.password === 'string' ? body.password : '';

    const result = authenticateUser({
      email,
      password,
      deviceLabel: parseDeviceLabel(req),
    });

    if (!result) {
      return NextResponse.json(
        { error: '邮箱或密码错误' },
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
