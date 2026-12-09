import { describe, expect, it } from 'vitest';
import { getAiUsageSnapshot, recordAiUsage } from '@/src/server/ai/usage';

describe('AI usage tracking', () => {
  it('records bounded usage entries', () => { const before = getAiUsageSnapshot().length; recordAiUsage({ endpoint: 'test', durationMs: 3, status: 'success' }); expect(getAiUsageSnapshot().length).toBe(before + 1); expect(getAiUsageSnapshot().at(-1)?.endpoint).toBe('test'); });
});
