export type AiUsage = { endpoint: string; userId?: string; durationMs: number; status: 'success' | 'error' };
const usage: AiUsage[] = [];
export function recordAiUsage(entry: AiUsage): void { usage.push(entry); if (usage.length > 1000) usage.shift(); }
export function getAiUsageSnapshot(): readonly AiUsage[] { return usage; }
