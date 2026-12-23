import { getDb } from '../db';
import type { AiUsage } from './usage';

export function recordAiUsagePersistent(entry: AiUsage): void {
  const db = getDb();
  db.exec('CREATE TABLE IF NOT EXISTS ai_usage (id TEXT PRIMARY KEY, endpoint TEXT NOT NULL, duration_ms INTEGER NOT NULL, status TEXT NOT NULL, created_at TEXT NOT NULL)');
  db.prepare('INSERT INTO ai_usage (id, endpoint, duration_ms, status, created_at) VALUES (?, ?, ?, ?, ?)').run(`aiu-${Date.now()}-${Math.random().toString(36).slice(2,8)}`, entry.endpoint, entry.durationMs, entry.status, new Date().toISOString());
}
