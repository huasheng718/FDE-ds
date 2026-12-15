import { NextRequest, NextResponse } from 'next/server';
import {
  getAuthFromRequest,
  listAdminAccounts,
  preRegisterEmail,
} from '@/src/server/auth';

export const dynamic = 'force-dynamic';

function isAdmin(auth: ReturnType<typeof getAuthFromRequest>): boolean {
  return Boolean(auth && (auth.user.role === 'admin' || auth.user.role === 'lead'));
}

export async function GET(req: NextRequest) {
  const auth = getAuthFromRequest(req);
  if (!auth) {
    return NextResponse.json({ error: '未登录' }, { status: 401 });
  }
  if (!isAdmin(auth)) {
    return NextResponse.json({ error: '仅管理员或团队负责人可管理账号' }, { status: 403 });
  }
  return NextResponse.json({ accounts: listAdminAccounts() });
}

export async function POST(req: NextRequest) {
  const auth = getAuthFromRequest(req, { requireCsrfCheck: true });
  if (!auth) {
    return NextResponse.json({ error: '未登录' }, { status: 401 });
  }
  if (!isAdmin(auth)) {
    return NextResponse.json({ error: '仅管理员或团队负责人可管理账号' }, { status: 403 });
  }

  try {
    const body = (await req.json()) as {
      email?: string;
      name?: string;
      memberId?: string;
      role?: string;
      department?: string;
      workspaceName?: string;
    };
    const accounts = preRegisterEmail({
      email: typeof body.email === 'string' ? body.email : '',
      name: typeof body.name === 'string' ? body.name : undefined,
      memberId: typeof body.memberId === 'string' ? body.memberId : undefined,
      role: body.role === 'bp_viewer' ? 'bp_viewer' : 'member',
      department: typeof body.department === 'string' ? body.department : undefined,
      workspaceName:
        typeof body.workspaceName === 'string' ? body.workspaceName : undefined,
    });
    return NextResponse.json({ accounts });
  } catch (err) {
    const code = err instanceof Error ? err.message : 'PREREGISTER_ERROR';
    if (code === 'INVALID_EMAIL') {
      return NextResponse.json({ error: '请输入有效的企业邮箱' }, { status: 400 });
    }
    if (code === 'EMAIL_EXISTS') {
      return NextResponse.json({ error: '该邮箱已存在账号' }, { status: 409 });
    }
    return NextResponse.json({ error: '预登记失败' }, { status: 500 });
  }
}
