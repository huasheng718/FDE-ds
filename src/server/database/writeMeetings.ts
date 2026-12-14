import type { DatabaseSync } from 'node:sqlite';
import type { MeetingRecord } from '../../types/fde';

export function listMeetings(db: DatabaseSync): MeetingRecord[] {
  return (
    db.prepare('SELECT * FROM meetings ORDER BY date DESC, start_time DESC, sort_order ASC').all() as Array<Record<string, unknown>>
  ).map((r) => ({
    id: String(r.id), title: String(r.title), type: r.type as MeetingRecord['type'], date: String(r.date),
    startTime: r.start_time ? String(r.start_time) : undefined, durationMinutes: r.duration_minutes == null ? undefined : Number(r.duration_minutes),
    projectId: r.project_id ? String(r.project_id) : undefined, taskId: r.task_id ? String(r.task_id) : undefined,
    attendees: JSON.parse(String(r.attendees_json)), notes: String(r.notes), createdAt: String(r.created_at), updatedAt: String(r.updated_at),
  })) as MeetingRecord[];
}

export function writeMeetings(db: DatabaseSync, items: MeetingRecord[]): void {
  db.prepare('DELETE FROM meetings').run();
  const stmt = db.prepare(`INSERT INTO meetings (
    id, title, type, date, start_time, duration_minutes, project_id, task_id,
    attendees_json, notes, created_at, updated_at, sort_order
  ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`);
  items.forEach((m, index) => stmt.run(
    m.id, m.title, m.type, m.date, m.startTime ?? null, m.durationMinutes ?? null,
    m.projectId ?? null, m.taskId ?? null, JSON.stringify(m.attendees), m.notes,
    m.createdAt, m.updatedAt, index,
  ));
}
