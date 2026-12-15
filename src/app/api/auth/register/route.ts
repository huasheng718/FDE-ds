import { NextRequest, NextResponse } from 'next/server';
import {
  attachSessionCookie,
  parseDeviceLabel,
  registerUser,
} from '@/src/server/auth';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      name?: string;
      phone?: string;
      email?: string;
      password?: string;
      department?: string;
      role?: string;
      workspaceName?: string;
    };

    const result = registerUser({
      name: typeof body.name === 'string' ? body.name : '',
      phone: typeof body.phone === 'string' ? body.phone : '',
      email: typeof body.email === 'string' ? body.email : undefined,
      password: typeof body.password === 'string' ? body.password : '',
      department: typeof body.department === 'string' ? body.department : '',
      role: body.role === 'bp_viewer' ? 'bp_viewer' : 'member',
      workspaceName: typeof body.workspaceName === 'string' ? body.workspaceName : '',
      deviceLabel: parseDeviceLabel(req),
    });

    if (result.status === 'pending') {
      return NextResponse.json({
        pending: true,
        status: 'pending',
        message: '注册申请已提交，请等待管理员审批后登录',
        user: result.user,
        settings: result.settings,
      });
    }

    const res = NextResponse.json({
      pending: false,
      status: 'active',
      user: result.user,
      settings: result.settings,
      token: result.token,
    });
    attachSessionCookie(res, result.token as string, req);
    return res;
  } catch (err) {
    const code = err instanceof Error ? err.message : 'REGISTER_ERROR';
    if (code === 'PHONE_EXISTS') {
      return NextResponse.json({ error: '该手机号已注册' }, { status: 409 });
    }
    if (code === 'EMAIL_EXISTS') {
      return NextResponse.json({ error: '该邮箱已被其他账号使用' }, { status: 409 });
    }
    if (code === 'INVALID_PHONE') {
      return NextResponse.json({ error: '请输入有效的手机号' }, { status: 400 });
    }
    if (code === 'INVALID_EMAIL') {
      return NextResponse.json({ error: '请输入有效的联系邮箱（选填）' }, { status: 400 });
    }
    if (code === 'WEAK_PASSWORD') {
      return NextResponse.json({ error: '密码长度至少为 6 位' }, { status: 400 });
    }
    if (code === 'INVALID_INPUT') {
      return NextResponse.json({ error: '请填写有效的姓名和手机号' }, { status: 400 });
    }
    return NextResponse.json({ error: '注册失败' }, { status: 500 });
  }
}
