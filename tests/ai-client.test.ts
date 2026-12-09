import { describe, expect, it, vi } from 'vitest';
import { checkAiRateLimit, getGeminiClient } from '@/src/server/ai/geminiClient';

describe('AI safeguards', () => {
  it('returns null when Gemini is not configured', () => { const old = process.env.GEMINI_API_KEY; delete process.env.GEMINI_API_KEY; expect(getGeminiClient()).toBeNull(); if (old) process.env.GEMINI_API_KEY = old; });
  it('limits repeated requests', () => { const key = `test-${Date.now()}`; for (let i=0;i<10;i++) expect(checkAiRateLimit(key)).toBe(true); expect(checkAiRateLimit(key)).toBe(false); });
});
