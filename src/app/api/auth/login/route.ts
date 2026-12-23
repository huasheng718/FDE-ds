import { NextRequest, NextResponse } from 'next/server';
import {
  attachSessionCookie,
  authenticateUser,
  isBootstrapNeeded,
  parseDeviceLabel,
} from '@/server/auth';
import type { AuthFailureReason } from '@/server/auth';
import {
  clearLoginFailures,
  getLoginRateLimit,
  recordLoginFailure,
} from '@/server/loginRateLimit';
import { normalizeChinaMobile } from '@/utils/phone';
import { verifyCaptchaChallenge } from '@/server/captcha';

export const dynamic = 'force-dynamic';

function clientIp(req: NextRequest): string {
  const forwarded = req.headers.get('x-forwarded-for');
  const candidate =
    forwarded?.split(',')[0]?.trim() ||
    req.headers.get('x-real-ip')?.trim() ||
    'unknown';
  return candidate.slice(0, 64);
}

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

    const body = (await req.json()) as {
      phone?: string;
      password?: string;
      captchaId?: string;
      captchaCode?: string;
    };
    const phone = typeof body.phone === 'string' ? body.phone : '';
    const password = typeof body.password === 'string' ? body.password : '';
    const captchaId = typeof body.captchaId === 'string' ? body.captchaId : '';
    const captchaCode = typeof body.captchaCode === 'string' ? body.captchaCode : '';
    const ip = clientIp(req);
    const ratePhone = normalizeChinaMobile(phone) || phone.trim().slice(0, 32) || 'unknown';

    const limited = getLoginRateLimit(ip, ratePhone);
    if (limited) {
      const res = NextResponse.json(
        { error: '登录尝试过于频繁，请稍后再试', retryAfterSeconds: limited.retryAfterSeconds },
        { status: 429 },
      );
      res.headers.set('Retry-After', String(limited.retryAfterSeconds));
      return res;
    }

    if (!verifyCaptchaChallenge(captchaId, captchaCode)) {
      return NextResponse.json(
        { error: '图形验证码错误或已过期，请刷新重试', code: 'CAPTCHA_INVALID' },
        { status: 400 },
      );
    }

    const result = authenticateUser({
      phone,
      password,
      deviceLabel: parseDeviceLabel(req),
    });

    if ('error' in result) {
      if (result.error === 'INVALID_CREDENTIALS') {
        recordLoginFailure(ip, ratePhone);
      }
      return NextResponse.json(
        { error: AUTH_ERRORS[result.error], code: result.error },
        { status: 401 },
      );
    }

    clearLoginFailures(ip, ratePhone);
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
