import { NextRequest, NextResponse } from 'next/server';
import { getAuthFromRequest } from '@/src/server/auth';
import { generateText } from '@/src/server/ai/geminiClient';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  if (!getAuthFromRequest(req, { requireCsrfCheck: true })) return NextResponse.json({ error: '未登录' }, { status: 401 });
  const auth = getAuthFromRequest(req, { requireCsrfCheck: true });
  if (!auth) return NextResponse.json({ error: '未登录' }, { status: 401 });
  try {
    const body = (await req.json()) as { text?: string };
    const text = body.text?.trim() || '';
    if (!text || text.length > 20000) return NextResponse.json({ error: '请输入 1-20000 字符需求' }, { status: 400 });
    const result = await generateText(`请分析以下 FDE 需求，输出摘要、利益相关方、风险、验收标准和建议任务。请使用中文，分点回答。\n\n${text}`);
    return NextResponse.json({ result });
  } catch (error) {
    if (error instanceof Error && error.message === 'AI_NOT_CONFIGURED') return NextResponse.json({ error: 'AI 未配置' }, { status: 503 }); if (error instanceof Error && error.message === 'AI_RATE_LIMITED') return NextResponse.json({ error: 'AI 请求过于频繁，请稍后重试' }, { status: 429 });
    return NextResponse.json({ error: 'AI 服务暂时不可用' }, { status: 502 });
  }
}
