import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { parseDingTalkDailyReport, toDailyReportEntry } from '../src/server/dingtalk/reportParser';
import { dingtalkMemberId, findOrCreateDingTalkMember } from '../src/server/dingtalk/memberDirectory';
import { runDailyReportSync, getSyncState, defaultSyncWindow } from '../src/server/dingtalk/dailyReportSync';
import { msUntilNextNine, shanghaiDateKey } from '../src/server/dingtalk/scheduler';
import { initSchema } from '../src/server/database/schema';

const groupUsers = [
  { name: '刘文武', nick: '楚客', openDingtalkId: 'id-chuke', role: '群主' },
  { name: '王子华', nick: '墨轲', openDingtalkId: 'id-moke', role: '普通成员' },
  { name: '郝欣豪', nick: '明安', openDingtalkId: 'id-mingan', role: '普通成员' },
  { name: '张茹', nick: '堂里', openDingtalkId: 'id-tangli', role: '普通成员' },
];

const sampleReport = (sender: string, date: string, name: string, title: string, body: string) => ({
  messageId: `msg-${date}-${sender}`,
  createTime: `${date} 20:00:00`,
  sender,
  messageType: 'richText',
  text: `**【FDE产品工程师日报｜${date}｜${name}｜${title}】**\n${body}`,
});

const messages = [
  sampleReport(
    '墨轲',
    '2026-12-23',
    '王子华',
    '智能交付工作台建设',
    '一、今日目标与结果\n1. 完成智能交付工作台原型开发并验证交付流程。\n二、风险与协同\n· 暂无。\n三、明日计划\n1. 选取历史交付记录进行回放验证并整理问题。',
  ),
  sampleReport(
    '明安',
    '2026-12-23',
    '郝欣豪（明安）',
    '业务答疑机器人',
    '一、今日目标与结果\n1. 完成答疑机器人链路稳定性优化。\n二、风险与协同\n· 整体部署至阿里云存在一定难度，可能影响后续稳定上线。\n三、明日计划\n1. 继续推进全场景验证及部署方案优化。',
  ),
  sampleReport(
    '堂里',
    '2026-12-23',
    '堂里',
    '诉讼工作台设计',
    '一、今日目标与结果\n1. 更新诉讼工作台页面设计与交互规范。\n二、明日计划\n1. 推进诉讼端到端流程其他设计。',
  ),
  {
    messageId: 'msg-digest',
    createTime: '2026-12-23 09:00:00',
    sender: '明安',
    text: '【AI 行业产业日报｜12 月 23 日】\n今日看点：外部行业新闻摘要。',
  },
  { messageId: 'msg-chat', createTime: '2026-12-23 14:00:00', sender: '楚客', text: '@AI产品工程师 请知悉团建安排。' },
];

function createDb() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'fde-dingtalk-'));
  const db = new DatabaseSync(path.join(dir, 'fde.db'));
  initSchema(db);
  db.exec(`CREATE TABLE IF NOT EXISTS dingtalk_sync_state (
    id INTEGER PRIMARY KEY CHECK (id = 1), last_run_at TEXT, last_status TEXT, last_error TEXT,
    last_message TEXT, report_count INTEGER NOT NULL DEFAULT 0, member_count INTEGER NOT NULL DEFAULT 0,
    new_member_count INTEGER NOT NULL DEFAULT 0, imported_count INTEGER NOT NULL DEFAULT 0,
    skipped_count INTEGER NOT NULL DEFAULT 0, window_start TEXT, window_end TEXT)`);
  const insertMember = db.prepare(`INSERT INTO members (
    id, name, initials, team_group, role, specialty, mode, employment_status, joined_date,
    resigned_date, mole_title, mole_variant, home_zone, knowledge_contributed, capacity_hours,
    grid_pos_json, zone_box_json, resource_mine_pos_json, resource_mine_name,
    primary_knowledge_layer_id, throughput_history_json, sort_order
  ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`);
  insertMember.run('fde-moke', '墨轲', '墨', 'AI 项目组', '交付', 'AI', '远程联调', 'active', null, null, '声呐勘探鼹', 'sonar', 'zone', 0, 40, '{"x":1,"y":2}', '{"x":1,"y":2,"width":1,"height":1}', '{"x":1,"y":2}', 'mine', 'tech-docs', '[]', 0);
  insertMember.run('fde-mingan', '明安', '明', 'AI 项目组', '知识库', 'RAG', '远程联调', 'active', null, null, '蓝图学者鼹', 'scholar', 'zone', 0, 40, '{"x":3,"y":4}', '{"x":3,"y":4,"width":1,"height":1}', '{"x":3,"y":4}', 'mine', 'tech-docs', '[]', 1);
  db.prepare(`INSERT INTO ai_agents (id, name, code, role, domain, variant, status, efficiency_pct, tasks_completed_today,
    pending_queue, avg_latency_sec, last_sync_time, current_job, recent_outputs_json, accent_hex, grid_pos_json,
    linked_entity_type, linked_entity_ids_json, sort_order) VALUES ('agent-fengyi','蜂一','BEE-01','日报收集 Agent',
    'reports','collector','running',99,28,1,1.4,'18:36','旧任务','[]','#0284C7','{"x":1,"y":1}','member','[]',0)`).run();
  return { db, dir };
}

let db: DatabaseSync;
let dir: string;

beforeEach(() => {
  const created = createDb();
  db = created.db;
  dir = created.dir;
});

afterEach(() => {
  db.close();
  fs.rmSync(dir, { recursive: true, force: true });
});

describe('DingTalk daily report parser', () => {
  it('parses a report header, risks, todos and knowledge docs', () => {
    const parsed = parseDingTalkDailyReport(messages[0]);
    expect(parsed).not.toBeNull();
    expect(parsed?.authorName).toBe('王子华');
    expect(parsed?.date).toBe('2026-12-23');
    expect(parsed?.time).toBe('20:00');
    expect(parsed?.summary).toContain('完成智能交付工作台原型开发');
    expect(parsed?.risks).toHaveLength(0); // 暂无 is dropped
    expect(parsed?.todos[0].text).toContain('选取历史交付记录进行回放验证');
  });

  it('extracts real risks and ignores industry digests and ordinary chat messages', () => {
    const withRisk = parseDingTalkDailyReport(messages[1]);
    expect(withRisk?.risks[0].text).toContain('阿里云');
    expect(withRisk?.risks[0].severity).toBe('warning');
    expect(parseDingTalkDailyReport(messages[3])).toBeNull();
    expect(parseDingTalkDailyReport(messages[4])).toBeNull();
  });

  it('supports designer reports and half-width pipe separators', () => {
    const designer = parseDingTalkDailyReport({
      messageId: 'm1',
      createTime: '2026-12-23 18:00:00',
      sender: '堂里',
      text: '【UI设计师｜2026-12-23｜堂里】\n一、今日目标与结果\n完成诉讼工作台页面设计。',
    });
    expect(designer?.date).toBe('2026-12-23');
    const pipe = parseDingTalkDailyReport({
      messageId: 'm2',
      createTime: '2026-12-23 18:00:00',
      sender: '汪淼',
      text: '【FDE产品工程师日报 | 2026-12-23 | 汪淼 | 数字人Demo】\n一、今日目标与结果\n完成数字人Demo设计。',
    });
    expect(pipe?.authorName).toBe('汪淼');
    expect(pipe?.date).toBe('2026-12-23');
  });

  it('produces deterministic report entries', () => {
    const parsed = parseDingTalkDailyReport(messages[0])!;
    const entry = toDailyReportEntry(parsed, 'fde-moke', 'proj-unassigned');
    expect(entry.id).toMatch(/^dr-dt-/);
    expect(entry.memberId).toBe('fde-moke');
    expect(entry.authorType).toBe('member');
    expect(entry.date).toBe('2026-12-23');
  });
});

describe('DingTalk member auto-registration', () => {
  it('derives a stable member id from the DingTalk open id', () => {
    const a = dingtalkMemberId({ dingtalkId: 'id-tangli', name: '堂里' });
    const b = dingtalkMemberId({ dingtalkId: 'id-tangli', name: '堂里' });
    expect(a).toBe(b);
    expect(a).toMatch(/^fde-dt-/);
    expect(dingtalkMemberId({ dingtalkId: 'id-other', name: '堂里' })).not.toBe(a);
  });

  it('creates a temporary member once and reuses it on later calls', () => {
    const first = findOrCreateDingTalkMember(db, { dingtalkId: 'id-tangli', name: '堂里', role: '钉钉群成员 · 待补充岗位' });
    expect(first.created).toBe(true);
    const second = findOrCreateDingTalkMember(db, { dingtalkId: 'id-tangli', name: '堂里' });
    expect(second.created).toBe(false);
    expect(second.memberId).toBe(first.memberId);
    const row = db.prepare('SELECT * FROM members WHERE id = ?').get(first.memberId) as Record<string, unknown>;
    expect(row.role).toContain('钉钉群成员');
    expect(row.specialty).toBe('待补充专业方向');
    const dossiers = db.prepare('SELECT COUNT(*) AS count FROM member_dossiers WHERE member_id = ?').get(first.memberId) as { count: number };
    expect(Number(dossiers.count)).toBe(1);
  });
});

describe('DingTalk daily report sync', () => {
  it('imports reports, links known members and auto-registers unregistered members', async () => {
    const result = await runDailyReportSync(db, {
      now: new Date('2026-12-23T21:00:00+08:00'),
      since: '2026-12-23 00:00:00',
      fetchMembers: async () => ({ items: groupUsers, complete: true }),
      fetchMessages: async () => ({ items: messages, complete: true }),
    });
    expect(result.status).toBe('success');
    expect(result.importedCount).toBe(3);
    expect(result.skippedCount).toBe(2);
    expect(result.newMembers.map((m) => m.name)).toEqual(['堂里']);
    expect(dingtalkMemberId({ dingtalkId: 'id-tangli', name: '堂里' })).toBe(result.newMembers[0].id);

    const rows = db.prepare('SELECT id, member_id, date FROM daily_reports ORDER BY sort_order').all() as Array<{ id: string; member_id: string; date: string }>;
    expect(rows).toHaveLength(3);
    expect(rows.map((r) => r.member_id)).toEqual(expect.arrayContaining(['fde-moke', 'fde-mingan', result.newMembers[0].id]));
    expect(rows.every((r) => r.date === '2026-12-23')).toBe(true);

    const state = getSyncState(db);
    expect(state?.last_status).toBe('success');
    expect(state?.imported_count).toBe(3);
    expect(state?.new_member_count).toBe(1);
  });

  it('deduplicates on re-run and updates the fengyi agent job', async () => {
    const options = {
      now: new Date('2026-12-23T21:00:00+08:00'),
      since: '2026-12-23 00:00:00',
      fetchMembers: async () => ({ items: groupUsers, complete: true }),
      fetchMessages: async () => ({ items: messages, complete: true }),
    };
    await runDailyReportSync(db, options);
    const second = await runDailyReportSync(db, options);
    expect(second.importedCount).toBe(0);
    expect(second.skippedCount).toBe(5);
    expect(second.newMembers).toHaveLength(0);
    const count = db.prepare('SELECT COUNT(*) AS count FROM daily_reports').get() as { count: number };
    expect(Number(count.count)).toBe(3);
    const agent = db.prepare("SELECT current_job, tasks_completed_today FROM ai_agents WHERE id='agent-fengyi'").get() as { current_job: string; tasks_completed_today: number };
    expect(agent.current_job).toContain('每日 09:00 同步钉钉群日报');
    expect(Number(agent.tasks_completed_today)).toBe(31);
  });

  it('records a failed run when DingTalk is unavailable', async () => {
    const result = await runDailyReportSync(db, {
      now: new Date('2026-12-23T09:00:00+08:00'),
      fetchMembers: async () => {
        throw new Error('DWS_NOT_AVAILABLE');
      },
      fetchMessages: async () => ({ items: [], complete: true }),
    });
    expect(result.status).toBe('failed');
    expect(result.error).toContain('DWS_NOT_AVAILABLE');
    expect(getSyncState(db)?.last_status).toBe('failed');
    expect(getSyncState(db)?.last_error).toContain('DWS_NOT_AVAILABLE');
  });
});

describe('DingTalk sync scheduling helpers', () => {
  it('computes the next 09:00 Asia/Shanghai from any moment', () => {
    const beforeNine = new Date('2026-12-24T08:30:00+08:00');
    expect(msUntilNextNine(beforeNine)).toBe(30 * 60 * 1000);
    const afterNine = new Date('2026-12-24T10:00:00+08:00');
    expect(msUntilNextNine(afterNine)).toBe(23 * 60 * 60 * 1000);
    expect(shanghaiDateKey(new Date('2026-12-23T17:00:00Z'))).toBe('2026-12-24');
    expect(defaultSyncWindow(new Date('2026-12-24T09:00:00+08:00')).since).toBe('2026-12-24 00:00:00');
  });
});
