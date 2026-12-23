import { NextRequest, NextResponse } from 'next/server';
import { getAuthFromRequest } from '@/server/auth';
import { generateText } from '@/server/ai/geminiClient';
import { sanitizeAiRequirementTitle } from '@/utils/requirementTitle';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  const auth = getAuthFromRequest(req, { requireCsrfCheck: true });
  if (!auth) return NextResponse.json({ error: '未登录' }, { status: 401 });

  try {
    const body = (await req.json()) as { text?: string };
    const text = body.text?.trim() || '';
    if (!text || text.length > 20000) {
      return NextResponse.json({ error: '请输入 1-20000 字符需求' }, { status: 400 });
    }
    const result = await generateText(
      `请根据以下原始需求描述总结一个简洁准确的中文需求标题，不超过 30 个字。只输出标题文本，不要引号、序号、前缀或解释。\n\n${text}`,
    );
    const title = sanitizeAiRequirementTitle(result);
    if (!title) {
      return NextResponse.json({ error: 'AI 未生成有效标题' }, { status: 502 });
    }
    return NextResponse.json({ title });
  } catch (error) {
    if (error instanceof Error && error.message === 'AI_NOT_CONFIGURED') {
      return NextResponse.json({ error: 'AI 未配置' }, { status: 503 });
    }
    if (error instanceof Error && error.message === 'AI_RATE_LIMITED') {
      return NextResponse.json({ error: 'AI 请求过于频繁，请稍后重试' }, { status: 429 });
    }
    return NextResponse.json({ error: 'AI 服务暂时不可用' }, { status: 502 });
  }
}
