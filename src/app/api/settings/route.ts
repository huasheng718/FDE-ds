import { NextRequest, NextResponse } from 'next/server';
import {
  getAuthFromRequest,
  rotateUserMcpToken,
  saveUserSettings,
} from '@/src/server/auth';
import type { UserSettings } from '@/src/types/fde';

export const dynamic = 'force-dynamic';

export async function PUT(req: NextRequest) {
  const auth = getAuthFromRequest(req, { requireCsrfCheck: true });
  if (!auth) {
    return NextResponse.json({ error: '未登录' }, { status: 401 });
  }

  try {
    const body = (await req.json()) as UserSettings;
    const settings = saveUserSettings(auth.user.id, body);
    return NextResponse.json({ settings });
  } catch {
    return NextResponse.json({ error: '设置保存失败' }, { status: 400 });
  }
}

export async function POST(req: NextRequest) {
  const auth = getAuthFromRequest(req, { requireCsrfCheck: true });
  if (!auth) {
    return NextResponse.json({ error: '未登录' }, { status: 401 });
  }

  const settings = rotateUserMcpToken(auth.user.id);
  return NextResponse.json({ settings });
}
