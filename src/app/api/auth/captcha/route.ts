import { NextResponse } from 'next/server';
import { issueCaptchaChallenge } from '@/server/captcha';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const challenge = issueCaptchaChallenge();
    return NextResponse.json(challenge, {
      headers: { 'Cache-Control': 'no-store' },
    });
  } catch {
    return NextResponse.json({ error: '图形验证码生成失败，请稍后重试' }, { status: 500 });
  }
}
