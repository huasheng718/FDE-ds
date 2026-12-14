import { DatabaseSync } from 'node:sqlite';
import { expect, it } from 'vitest';
import { initSchema } from '../src/server/database/schema';
import { listMeetings, writeMeetings } from '../src/server/database/writeMeetings';
import { validMeetings, type MeetingRecord } from '../src/types/meetings';

const base: MeetingRecord = {
  id: '1', title: '交付复盘', date: '2026-12-14', type: 'weekly',
  attendees: ['甲', '乙'], source: 'manual', notes: '安排回访', createdAt: '2026-12-14', updatedAt: '2026-12-14',
};
it('persists independent links, edits, and deletion in SQLite', () => {
  const db = new DatabaseSync(':memory:');
  try {
    initSchema(db);
    const records: MeetingRecord[] = [base,
      { ...base, id: '2', type: 'daily', taskId: 't' },
      { ...base, id: '3', type: 'project', projectId: 'p' },
      { ...base, id: '4', type: 'other', projectId: 'p', taskId: 't' },
    ];
    expect(validMeetings(records)).toBe(true);
    writeMeetings(db, records);
    initSchema(db);
    expect(listMeetings(db)).toEqual(records);
    const changed = { ...base, notes: '已回访', startTime: '09:15', durationMinutes: 30 };
    writeMeetings(db, [changed]);
    expect(listMeetings(db)).toEqual([changed]);
    writeMeetings(db, []);
    expect(listMeetings(db)).toEqual([]);
  } finally { db.close(); }
});
it('rejects invalid dates, blank titles, unknown types and duplicate ids', () => {
  for (const patch of [{ date: '2026-02-30' }, { title: ' ' }, { type: 'invalid' }]) {
    expect(validMeetings([{ ...base, ...patch }])).toBe(false);
  }
  expect(validMeetings([base, base])).toBe(false);
});
