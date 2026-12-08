import { NextRequest, NextResponse } from 'next/server';
import {
  getAuthFromRequest,
  getUserSettings,
  isBootstrapNeeded,
  listDirectoryEmails,
} from '@/src/server/auth';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const needsBootstrap = isBootstrapNeeded();
  const auth = getAuthFromRequest(req);

  if (!auth) {
    return NextResponse.json({
      authenticated: false,
      needsBootstrap,
      directory: listDirectoryEmails(),
    });
  }

  const settings = getUserSettings(auth.user.id);
  return NextResponse.json({
    authenticated: true,
    needsBootstrap: false,
    user: auth.user,
    settings,
  });
}
