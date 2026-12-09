import { GoogleGenAI } from '@google/genai';
import { recordAiUsage } from './usage';
import { recordAiUsagePersistent } from './usageStore';

export function getGeminiClient(): GoogleGenAI | null {
  const key = process.env.GEMINI_API_KEY?.trim();
  return key ? new GoogleGenAI({ apiKey: key }) : null;
}

const requestCounts = new Map<string, { count: number; resetAt: number }>();

export function checkAiRateLimit(key: string, limit = 10): boolean {
  const now = Date.now(); const current = requestCounts.get(key);
  if (!current || current.resetAt <= now) { requestCounts.set(key, { count: 1, resetAt: now + 60_000 }); return true; }
  if (current.count >= limit) return false; current.count += 1; return true;
}

export async function generateText(prompt: string, rateLimitKey = 'global'): Promise<string> {
  if (!checkAiRateLimit(rateLimitKey)) throw new Error('AI_RATE_LIMITED');
  const client = getGeminiClient();
  if (!client) throw new Error('AI_NOT_CONFIGURED');
  const model = process.env.GEMINI_MODEL?.trim() || 'gemini-2.0-flash';
  const started = Date.now();
  try {
    const response = await client.models.generateContent({ model, contents: prompt });
    const usage = { endpoint: 'generateText', durationMs: Date.now() - started, status: 'success' as const }; recordAiUsage(usage); recordAiUsagePersistent(usage);
    return response.text?.trim() || '';
  } catch (error) {
    const usage = { endpoint: 'generateText', durationMs: Date.now() - started, status: 'error' as const }; recordAiUsage(usage); recordAiUsagePersistent(usage);
    throw error;
  }
}
