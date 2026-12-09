import { getDb } from './db';

export type IssueSyncAudit = { issueId: string; action: string; fromStatus?: string; toStatus: string; externalId?: string; externalUrl?: string; actor?: string; error?: string };

export function recordIssueSyncEvent(event: IssueSyncAudit): void {
  const db = getDb();
  db.prepare('INSERT INTO issue_sync_events (id, issue_id, action, from_status, to_status, external_id, external_url, actor, error, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)').run(`ise-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`, event.issueId, event.action, event.fromStatus ?? null, event.toStatus, event.externalId ?? null, event.externalUrl ?? null, event.actor ?? null, event.error ?? null, new Date().toISOString());
}
