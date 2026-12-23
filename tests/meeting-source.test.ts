import { describe, expect, it } from 'vitest';
import { validMeetingSourceUrl, validMeetings, type MeetingRecord } from '../src/types/meetings';
const base: MeetingRecord = { id: 'm1', title: '会议纪要', type: 'daily', date: '2026-12-14', attendees: [], source: 'manual', notes: '讨论事项', createdAt: '2026-12-14T09:00:00.000Z', updatedAt: '2026-12-14T09:00:00.000Z' };
describe('meeting source boundaries', () => {
  it('accepts only HTTPS IMA and DingTalk meeting links', () => {
    expect(validMeetingSourceUrl('https://ima.qq.com/record/1')).toBe(true);
    expect(validMeetingSourceUrl('https://meeting.dingtalk.com/record/2')).toBe(true);
    expect(validMeetingSourceUrl('http://ima.qq.com/record/1')).toBe(false);
    expect(validMeetingSourceUrl('https://evil.example/path')).toBe(false);
    expect(validMeetingSourceUrl('https://ima.qq.com.evil.example/path')).toBe(false);
  });
  it('requires transcript notes and preserves explicit source metadata', () => {
    expect(validMeetings([{ ...base, source: 'ima', sourceUrl: 'https://ima.qq.com/record/1' }])).toBe(true);
    expect(validMeetings([{ ...base, notes: '' }])).toBe(false);
    expect(validMeetings([{ ...base, sourceFileName: 'minutes.vtt' }])).toBe(true);
  });
});
