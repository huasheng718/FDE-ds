import { NextRequest, NextResponse } from 'next/server';
import { getAuthFromRequest, updateUserProfileInDb } from '@/src/server/auth';

export const dynamic = 'force-dynamic';

export async function PATCH(req: NextRequest) {
  const auth = getAuthFromRequest(req, { requireCsrfCheck: true });
  if (!auth) {
    return NextResponse.json({ error: '未登录' }, { status: 401 });
  }

  try {
    const body = (await req.json()) as {
      name?: string;
      email?: string;
      department?: string;
      workspaceName?: string;
      wecomBound?: boolean;
      phone?: string;
      title?: string;
      bio?: string;
      avatarColor?: string;
      memberMode?: string;
      memberCapacityHours?: number;
    };

    const user = updateUserProfileInDb(auth.user.id, {
      name: typeof body.name === 'string' ? body.name : auth.user.name,
      email: typeof body.email === 'string' ? body.email : auth.user.email,
      department:
        typeof body.department === 'string' ? body.department : auth.user.department,
      workspaceName:
        typeof body.workspaceName === 'string'
          ? body.workspaceName
          : auth.user.workspaceName,
      wecomBound: Boolean(body.wecomBound),
      phone: typeof body.phone === 'string' ? body.phone : undefined,
      title: typeof body.title === 'string' ? body.title : undefined,
      bio: typeof body.bio === 'string' ? body.bio : undefined,
      avatarColor: typeof body.avatarColor === 'string' ? body.avatarColor : undefined,
      memberMode: typeof body.memberMode === 'string' ? body.memberMode : undefined,
      memberCapacityHours:
        typeof body.memberCapacityHours === 'number'
          ? body.memberCapacityHours
          : undefined,
    });

    return NextResponse.json({ user });
  } catch {
    return NextResponse.json({ error: '个人资料保存失败' }, { status: 400 });
  }
}
