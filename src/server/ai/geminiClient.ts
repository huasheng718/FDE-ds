import { recordAiUsage } from './usage';
import { recordAiUsagePersistent } from './usageStore';
import { generateTextWithOpenCode } from './opencodeClient';

export function getGeminiClient(): null { return null; }

const requestCounts = new Map<string, { count: number; resetAt: number }>();

export function checkAiRateLimit(key: string, limit = 10): boolean {
  const now = Date.now(); const current = requestCounts.get(key);
  if (!current || current.resetAt <= now) { requestCounts.set(key, { count: 1, resetAt: now + 60_000 }); return true; }
  if (current.count >= limit) return false; current.count += 1; return true;
}

export async function generateText(prompt: string, rateLimitKey = 'global'): Promise<string> {
  if (!checkAiRateLimit(rateLimitKey)) throw new Error('AI_RATE_LIMITED');
  const started = Date.now();
  try {
    const result = await generateTextWithOpenCode(prompt);
    const usage = { endpoint: 'generateText', durationMs: Date.now() - started, status: 'success' as const }; recordAiUsage(usage); recordAiUsagePersistent(usage);
    return result;
  } catch (error) {
    const usage = { endpoint: 'generateText', durationMs: Date.now() - started, status: 'error' as const }; recordAiUsage(usage); recordAiUsagePersistent(usage);
    if (error instanceof Error && error.message.startsWith('OPENCODE_UNAVAILABLE')) throw new Error('AI_NOT_CONFIGURED');
    throw error;
  }
}
