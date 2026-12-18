import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';
import {
  deriveRequirementFallbackTitle,
  sanitizeAiRequirementTitle,
} from '../src/utils/requirementTitle';

const mocks = vi.hoisted(() => ({ auth: vi.fn(), generateText: vi.fn() }));
vi.mock('../src/server/auth', () => ({ getAuthFromRequest: mocks.auth }));
vi.mock('../src/server/ai/geminiClient', () => ({ generateText: mocks.generateText }));

import { POST } from '../src/app/api/ai/requirement-title/route';

function request(body: unknown) {
  return new NextRequest('http://localhost/api/ai/requirement-title', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
}

describe('requirement title generation', () => {
  it('falls back to the complete first sentence of markdown description', () => {
    expect(
      deriveRequirementFallbackTitle(
        '# 客户原话\n\n**财务支持部**反馈：上线前埋点字段变更经常未同步。后续需要自动核验。',
      ),
    ).toBe('客户原话');
    expect(
      deriveRequirementFallbackTitle(
        '财务支持部反馈：上线前埋点字段变更经常未同步。后续需要自动核验。',
      ),
    ).toBe('财务支持部反馈：上线前埋点字段变更经常未同步');
    expect(deriveRequirementFallbackTitle('只有一句话没有标点')).toBe('只有一句话没有标点');
    expect(deriveRequirementFallbackTitle('   ')).toBe('未命名原始需求');
  });

  it('sanitizes AI title output to a single clean title line', () => {
    expect(sanitizeAiRequirementTitle('标题：“峰哥权限隔离”\n这是解释')).toBe('峰哥权限隔离');
    expect(sanitizeAiRequirementTitle('- 需求标题：跨部门数据口径自动核验。')).toBe(
      '跨部门数据口径自动核验',
    );
    expect(sanitizeAiRequirementTitle('`RAG 召回率优化`')).toBe('RAG 召回率优化');
    expect(sanitizeAiRequirementTitle('\n  ')).toBe('');
  });

  describe('POST /api/ai/requirement-title', () => {
    beforeEach(() => {
      vi.resetAllMocks();
      mocks.auth.mockReturnValue({ user: { id: 'user-1' } });
    });

    it('returns and sanitizes the generated title', async () => {
      mocks.generateText.mockResolvedValue('需求标题：客户原话汇总\n解释');
      const response = await POST(request({ text: '财务部希望峰哥支持权限隔离空间。' }));
      expect(response.status).toBe(200);
      expect(await response.json()).toEqual({ title: '客户原话汇总' });
      expect(mocks.generateText).toHaveBeenCalledWith(
        expect.stringContaining('财务部希望峰哥支持权限隔离空间'),
      );
    });

    it('rejects unauthenticated and invalid input', async () => {
      mocks.auth.mockReturnValue(null);
      expect((await POST(request({ text: 'x' }))).status).toBe(401);
      mocks.auth.mockReturnValue({ user: { id: 'user-1' } });
      expect((await POST(request({ text: '  ' }))).status).toBe(400);
      expect((await POST(request({ text: 'x'.repeat(20001) }))).status).toBe(400);
      expect(mocks.generateText).not.toHaveBeenCalled();
    });

    it('maps AI failures to 503/429/502', async () => {
      mocks.generateText.mockRejectedValueOnce(new Error('AI_NOT_CONFIGURED'));
      expect((await POST(request({ text: '需求描述' }))).status).toBe(503);
      mocks.generateText.mockRejectedValueOnce(new Error('AI_RATE_LIMITED'));
      expect((await POST(request({ text: '需求描述' }))).status).toBe(429);
      mocks.generateText.mockRejectedValueOnce(new Error('boom'));
      expect((await POST(request({ text: '需求描述' }))).status).toBe(502);
    });

    it('rejects empty AI title output', async () => {
      mocks.generateText.mockResolvedValue('   ');
      expect((await POST(request({ text: '需求描述' }))).status).toBe(502);
    });
  });
});
