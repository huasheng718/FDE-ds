import { NextRequest, NextResponse } from 'next/server';
import {
  attachSessionCookie,
  claimAdminBootstrap,
  parseDeviceLabel,
} from '@/src/server/auth';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      phone?: string;
      email?: string;
      name?: string;
      password?: string;
    };
    const phone = typeof body.phone === 'string' ? body.phone : '';
    const name = typeof body.name === 'string' ? body.name : undefined;
    const email = typeof body.email === 'string' ? body.email : undefined;
    const password = typeof body.password === 'string' ? body.password : '';

    const result = claimAdminBootstrap({
      phone,
      name,
      email,
      password,
      deviceLabel: parseDeviceLabel(req),
    });

    const res = NextResponse.json({
      user: result.user,
      settings: result.settings,
      token: result.token,
    });
    attachSessionCookie(res, result.token, req);
    return res;
  } catch (err) {
    const code = err instanceof Error ? err.message : 'BOOTSTRAP_ERROR';
    if (code === 'BOOTSTRAP_LOCKED') {
      return NextResponse.json(
        { error: '系统管理员已完成初始化，请使用账号密码登录' },
        { status: 409 },
      );
    }
    if (code === 'INVALID_PHONE') {
      return NextResponse.json({ error: '请输入有效的手机号' }, { status: 400 });
    }
    if (code === 'INVALID_EMAIL') {
      return NextResponse.json({ error: '请输入有效的联系邮箱（选填）' }, { status: 400 });
    }
    if (code === 'EMAIL_EXISTS') {
      return NextResponse.json({ error: '该邮箱已被其他账号使用' }, { status: 409 });
    }
    if (code === 'WEAK_PASSWORD') {
      return NextResponse.json({ error: '密码长度至少为 6 位' }, { status: 400 });
    }
    return NextResponse.json({ error: '初始化失败' }, { status: 500 });
  }
}
