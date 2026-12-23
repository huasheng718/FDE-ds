import { getDb } from '../db';

export interface StoredAiUsage { id: string; endpoint: string; durationMs: number; status: string; createdAt: string; }

export function listAiUsage(limit = 50): StoredAiUsage[] {
  const db = getDb();
  db.exec('CREATE TABLE IF NOT EXISTS ai_usage (id TEXT PRIMARY KEY, endpoint TEXT NOT NULL, duration_ms INTEGER NOT NULL, status TEXT NOT NULL, created_at TEXT NOT NULL)');
  const rows = db.prepare('SELECT * FROM ai_usage ORDER BY created_at DESC LIMIT ?').all(limit) as Array<Record<string, unknown>>;
  return rows.map((row) => ({ id: String(row.id), endpoint: String(row.endpoint), durationMs: Number(row.duration_ms), status: String(row.status), createdAt: String(row.created_at) }));
}

export function summarizeAiUsage(): { total: number; errors: number } {
  const db = getDb();
  db.exec('CREATE TABLE IF NOT EXISTS ai_usage (id TEXT PRIMARY KEY, endpoint TEXT NOT NULL, duration_ms INTEGER NOT NULL, status TEXT NOT NULL, created_at TEXT NOT NULL)');
  const row = db.prepare("SELECT COUNT(*) AS total, SUM(CASE WHEN status = 'error' THEN 1 ELSE 0 END) AS errors FROM ai_usage").get() as { total: number; errors: number | null };
  return { total: Number(row.total ?? 0), errors: Number(row.errors ?? 0) };
}
