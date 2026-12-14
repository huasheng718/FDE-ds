import type { DatabaseSync } from 'node:sqlite';
import type { MeetingRecord } from '../../types/fde';

export function listMeetings(db: DatabaseSync): MeetingRecord[] {
  const rows = db.prepare('SELECT * FROM meetings ORDER BY date DESC, start_time DESC, sort_order ASC').all() as Array<Record<string, unknown>>;
  return rows.map(row => ({
    id: String(row.id), title: String(row.title), type: row.type as MeetingRecord['type'], date: String(row.date),
    startTime: row.start_time ? String(row.start_time) : undefined, durationMinutes: row.duration_minutes == null ? undefined : Number(row.duration_minutes),
    projectId: row.project_id ? String(row.project_id) : undefined, taskId: row.task_id ? String(row.task_id) : undefined,
    attendees: JSON.parse(String(row.attendees_json)), source: row.source as MeetingRecord['source'],
    sourceUrl: row.source_url ? String(row.source_url) : undefined, sourceFileName: row.source_file_name ? String(row.source_file_name) : undefined,
    notes: String(row.notes), createdAt: String(row.created_at), updatedAt: String(row.updated_at),
  }));
}

export function writeMeetings(db: DatabaseSync, items: MeetingRecord[]): void {
  db.prepare('DELETE FROM meetings').run();
  const stmt = db.prepare(`INSERT INTO meetings (id, title, type, date, start_time, duration_minutes, project_id, task_id, attendees_json, source, source_url, source_file_name, notes, created_at, updated_at, sort_order) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`);
  items.forEach((item, index) => stmt.run(item.id, item.title, item.type, item.date, item.startTime ?? null, item.durationMinutes ?? null, item.projectId ?? null, item.taskId ?? null, JSON.stringify(item.attendees), item.source, item.sourceUrl ?? null, item.sourceFileName ?? null, item.notes, item.createdAt, item.updatedAt, index));
}
