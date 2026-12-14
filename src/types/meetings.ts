export type MeetingType = 'daily' | 'project' | 'weekly' | 'other';

export const meetingLabels: Record<MeetingType, string> = {
  daily: '日站会', project: '项目会', weekly: '周会', other: '其他会议',
};

export type MeetingSource = 'manual' | 'ima' | 'dingtalk' | 'file';

export interface MeetingRecord {
  id: string;
  title: string;
  type: MeetingType;
  date: string;
  startTime?: string;
  durationMinutes?: number;
  projectId?: string;
  taskId?: string;
  attendees: string[];
  source: MeetingSource;
  sourceUrl?: string;
  sourceFileName?: string;
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export function validMeetingSourceUrl(value: string): boolean {
  try { const url = new URL(value); return url.protocol === 'https:' && /(^|\.)ima\.qq\.com$|(^|\.)meeting\.dingtalk\.com$|(^|\.)alidocs\.dingtalk\.com$/.test(url.hostname); } catch { return false; }
}

export function validMeetings(items: unknown[]): boolean {
  const ids = new Set<string>();
  return items.every(value => {
    if (!value || typeof value !== 'object') return false;
    const m = value as Partial<MeetingRecord>;
    if (!m.id || typeof m.id !== 'string' || ids.has(m.id)) return false;
    ids.add(m.id);
    return typeof m.title === 'string' && !!m.title.trim() && m.title.length <= 150 &&
      typeof m.type === 'string' && Object.hasOwn(meetingLabels, m.type) &&
      typeof m.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(m.date) &&
      Number.isFinite(Date.parse(m.date)) && new Date(m.date).toISOString().startsWith(m.date) &&
      (m.startTime === undefined || (typeof m.startTime === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(m.startTime))) &&
      (m.durationMinutes === undefined || (Number.isInteger(m.durationMinutes) && m.durationMinutes > 0 && m.durationMinutes <= 1440)) &&
      [m.projectId, m.taskId].every(id => id === undefined || typeof id === 'string') &&
      Array.isArray(m.attendees) && m.attendees.every(person => typeof person === 'string') &&
      ['manual', 'ima', 'dingtalk', 'file'].includes(m.source ?? 'manual') &&
      (m.sourceUrl === undefined || (typeof m.sourceUrl === 'string' && validMeetingSourceUrl(m.sourceUrl))) &&
      (m.sourceFileName === undefined || typeof m.sourceFileName === 'string') &&
      typeof m.notes === 'string' && !!m.notes.trim() && m.notes.length <= 200000 &&
      m.attendees.length <= 100 && m.attendees.every(person => person.length <= 150) &&
      [m.createdAt, m.updatedAt].every(text => typeof text === 'string');
  });
}
