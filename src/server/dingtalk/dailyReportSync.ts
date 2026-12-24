import type { DatabaseSync } from 'node:sqlite';
import type { FdeProject } from '../../types/fde';
import { fetchDingTalkGroupMessages, listDingTalkGroupMembers, type DingTalkGroupMessage, type DingTalkGroupUser } from './dwsClient';
import { parseDingTalkDailyReport, toDailyReportEntry } from './reportParser';
import { findOrCreateDingTalkMember, mapHeaderToKnownMember, resolveDingTalkIdentity } from './memberDirectory';

export interface SyncStateRow {
  last_run_at: string | null;
  last_status: 'success' | 'failed' | null;
  last_error: string | null;
  last_message: string | null;
  report_count: number;
  member_count: number;
  new_member_count: number;
  imported_count: number;
  skipped_count: number;
  window_start: string | null;
  window_end: string | null;
}

export interface DailyReportSyncResult {
  status: 'success' | 'failed';
  message: string;
  windowStart: string;
  windowEnd: string;
  reportCount: number;
  importedCount: number;
  skippedCount: number;
  newMembers: Array<{ id: string; name: string }>;
  memberCount: number;
  projectId: string;
  complete: boolean;
  error?: string;
}

const UNKNOWN_PROJECT_ID = 'proj-unassigned';

export function defaultSyncWindow(now: Date = new Date()): { since: string; until: string } {
  const shanghai = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Shanghai',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now);
  const since = `${shanghai} 00:00:00`;
  return { since, until: now.toISOString() };
}

export function getSyncState(db: DatabaseSync): SyncStateRow | null {
  const row = db.prepare('SELECT * FROM dingtalk_sync_state WHERE id = 1').get() as
    | Record<string, unknown>
    | undefined;
  if (!row) return null;
  return {
    last_run_at: row.last_run_at ? String(row.last_run_at) : null,
    last_status: (row.last_status as SyncStateRow['last_status']) ?? null,
    last_error: row.last_error ? String(row.last_error) : null,
    last_message: row.last_message ? String(row.last_message) : null,
    report_count: Number(row.report_count ?? 0),
    member_count: Number(row.member_count ?? 0),
    new_member_count: Number(row.new_member_count ?? 0),
    imported_count: Number(row.imported_count ?? 0),
    skipped_count: Number(row.skipped_count ?? 0),
    window_start: row.window_start ? String(row.window_start) : null,
    window_end: row.window_end ? String(row.window_end) : null,
  };
}

export function saveSyncState(db: DatabaseSync, result: DailyReportSyncResult): void {
  db.prepare(`
    INSERT INTO dingtalk_sync_state (
      id, last_run_at, last_status, last_error, last_message, report_count,
      member_count, new_member_count, imported_count, skipped_count, window_start, window_end
    ) VALUES (1, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET
      last_run_at = excluded.last_run_at,
      last_status = excluded.last_status,
      last_error = excluded.last_error,
      last_message = excluded.last_message,
      report_count = excluded.report_count,
      member_count = excluded.member_count,
      new_member_count = excluded.new_member_count,
      imported_count = excluded.imported_count,
      skipped_count = excluded.skipped_count,
      window_start = excluded.window_start,
      window_end = excluded.window_end
  `).run(
    new Date().toISOString(),
    result.status,
    result.error ?? null,
    result.message,
    result.reportCount,
    result.memberCount,
    result.newMembers.length,
    result.importedCount,
    result.skippedCount,
    result.windowStart,
    result.windowEnd,
  );
}

export function matchProjectId(rawText: string, projects: FdeProject[]): string {
  const matched = projects.find(
    (project) =>
      rawText.includes(project.name) ||
      rawText.includes(project.teamGroup) ||
      rawText.includes(project.zoneName.slice(0, 2)),
  );
  return matched?.id ?? UNKNOWN_PROJECT_ID;
}

function ensureUnassignedProject(db: DatabaseSync): void {
  const existing = db.prepare('SELECT id FROM projects WHERE id = ?').get(UNKNOWN_PROJECT_ID) as
    | { id: string }
    | undefined;
  if (existing) return;
  const count = (db.prepare('SELECT COUNT(*) AS count FROM projects').get() as { count: number } | undefined)?.count ?? 0;
  db.prepare(`
    INSERT INTO projects (
      id, code, name, client, team_group, zone_name, mineral_type, stage,
      progress, target_progress, monthly_goal_pct, monthly_goal_target,
      knowledge_docs_count, status, lifecycle_status, sla_days_left, blocker_summary,
      milestones_json, grid_pos_json, velocity_history_json, sort_order
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    UNKNOWN_PROJECT_ID,
    'SYS-00',
    '钉钉群未归类日报',
    '内部',
    'AI 项目组',
    '未归类矿区',
    '待归类',
    '方案验证',
    0,
    100,
    0,
    100,
    0,
    'nominal',
    'active',
    0,
    '钉钉日报自动同步时暂未匹配到项目的临时归集区',
    JSON.stringify([]),
    JSON.stringify({ x: 0, y: 0 }),
    JSON.stringify([]),
    count,
  );
}

export interface SyncRunOptions {
  now?: Date;
  since?: string;
  group?: string;
  fetchMembers?: () => Promise<{ items: DingTalkGroupUser[]; complete: boolean }>;
  fetchMessages?: (since: string) => Promise<{ items: DingTalkGroupMessage[]; complete: boolean }>;
}

/**
 * Pull today's member reports from the DingTalk group, auto-register unknown
 * members and import reports. Safe to re-run: message ids dedupe reports.
 */
export async function runDailyReportSync(
  db: DatabaseSync,
  options: SyncRunOptions = {},
): Promise<DailyReportSyncResult> {
  const now = options.now ?? new Date();
  const window = defaultSyncWindow(now);
  const since = options.since ?? window.since;
  const windowEnd = window.until;

  let memberFetch: { items: DingTalkGroupUser[]; complete: boolean };
  let messageFetch: { items: DingTalkGroupMessage[]; complete: boolean };
  try {
    const fetchMembers =
      options.fetchMembers ??
      (async () => {
        const result = await listDingTalkGroupMembers(options.group);
        return { items: result.items, complete: result.complete };
      });
    const fetchMessages =
      options.fetchMessages ??
      (async (start: string) => {
        const result = await fetchDingTalkGroupMessages({ group: options.group, since: start });
        return { items: result.items, complete: result.complete };
      });
    memberFetch = await fetchMembers();
    messageFetch = await fetchMessages(since);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    const result: DailyReportSyncResult = {
      status: 'failed',
      message: `钉钉日报同步失败：${message}`,
      windowStart: since,
      windowEnd,
      reportCount: 0,
      importedCount: 0,
      skippedCount: 0,
      newMembers: [],
      memberCount: 0,
      projectId: UNKNOWN_PROJECT_ID,
      complete: false,
      error: message,
    };
    try {
      saveSyncState(db, result);
    } catch {
      // The failure is already returned to the caller.
    }
    return result;
  }

  const directory = memberFetch.items;
  const projectRows = db.prepare('SELECT * FROM projects ORDER BY sort_order').all() as Array<Record<string, unknown>>;
  const projects = projectRows.map((row) => ({
    id: String(row.id),
    code: String(row.code),
    name: String(row.name),
    client: String(row.client),
    teamGroup: row.team_group as FdeProject['teamGroup'],
    zoneName: String(row.zone_name),
    mineralType: String(row.mineral_type),
    stage: row.stage as FdeProject['stage'],
    progress: Number(row.progress),
    targetProgress: Number(row.target_progress),
    monthlyGoalPct: Number(row.monthly_goal_pct),
    monthlyGoalTarget: Number(row.monthly_goal_target),
    knowledgeDocsCount: Number(row.knowledge_docs_count),
    status: row.status as FdeProject['status'],
    lifecycleStatus: (row.lifecycle_status as FdeProject['lifecycleStatus']) ?? 'active',
    slaDaysLeft: Number(row.sla_days_left),
    blockerSummary: row.blocker_summary ? String(row.blocker_summary) : undefined,
    milestones: JSON.parse(String(row.milestones_json ?? '[]')),
    gridPos: JSON.parse(String(row.grid_pos_json ?? '{"x":0,"y":0}')),
    velocityHistory: JSON.parse(String(row.velocity_history_json ?? '[]')),
  })) as FdeProject[];

  const parsedReports: Array<{
    parsed: NonNullable<ReturnType<typeof parseDingTalkDailyReport>>;
    memberId: string;
    projectId: string;
  }> = [];
  const newMembers: Array<{ id: string; name: string }> = [];
  const seenReportIds = new Set<string>();
  let skippedCount = 0;

  db.exec('BEGIN IMMEDIATE');
  try {
    ensureUnassignedProject(db);
    const currentMembers = (
      db.prepare('SELECT id, name FROM members ORDER BY sort_order').all() as Array<{ id: string; name: string }>
    ).map((row) => ({ id: String(row.id), name: String(row.name) }));

    for (const message of messageFetch.items) {
      const parsed = parseDingTalkDailyReport(message);
      if (!parsed) {
        skippedCount += 1;
        continue;
      }
      if (seenReportIds.has(parsed.messageId)) {
        skippedCount += 1;
        continue;
      }
      seenReportIds.add(parsed.messageId);

      // Prefer an already registered member whose display name matches the report header.
      const known = mapHeaderToKnownMember(parsed.authorName, currentMembers as never);
      let memberId: string;
      if (known) {
        memberId = known.id;
      } else {
        const identity = resolveDingTalkIdentity({
          sender: message.sender,
          headerName: parsed.authorName,
          directory,
        });
        const resolved = findOrCreateDingTalkMember(db, identity);
        memberId = resolved.memberId;
        if (resolved.created) {
          newMembers.push({ id: resolved.memberId, name: identity.name });
        }
      }

      const projectId = matchProjectId(parsed.rawText, projects);
      parsedReports.push({ parsed, memberId, projectId });
    }

    const existingIds = new Set(
      (
        db.prepare('SELECT id FROM daily_reports').all() as Array<{ id: string }>
      ).map((row) => row.id),
    );
    const nextSort = (
      (db.prepare('SELECT COALESCE(MAX(sort_order), -1) AS max FROM daily_reports').get() as
        | { max: number }
        | undefined
      )?.max ?? -1
    ) + 1;
    let sortOrder = nextSort;
    const insertReport = db.prepare(`
      INSERT INTO daily_reports (
        id, date, time, author_type, member_id, project_id, summary,
        monthly_goal_delta, risks_json, todos_json, knowledge_docs_json, raw_text, sort_order
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    let importedCount = 0;
    for (const item of parsedReports) {
      const entry = toDailyReportEntry(item.parsed, item.memberId, item.projectId);
      if (existingIds.has(entry.id)) {
        skippedCount += 1;
        continue;
      }
      existingIds.add(entry.id);
      insertReport.run(
        entry.id,
        entry.date,
        entry.time,
        entry.authorType ?? 'member',
        entry.memberId,
        entry.projectId,
        entry.summary,
        entry.monthlyGoalDelta,
        JSON.stringify(entry.risks),
        JSON.stringify(entry.todos),
        JSON.stringify(entry.knowledgeDocs),
        entry.rawText ?? null,
        sortOrder,
      );
      sortOrder += 1;
      importedCount += 1;
    }

    // Update fengyi agent status and outputs to show the latest sync run.
    const fengyi = db.prepare("SELECT * FROM ai_agents WHERE id = 'agent-fengyi'").get() as
      | Record<string, unknown>
      | undefined;
    if (fengyi) {
      const nowTime = new Intl.DateTimeFormat('zh-CN', {
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
        timeZone: 'Asia/Shanghai',
      }).format(now);
      const riskCount = parsedReports.reduce((sum, item) => sum + item.parsed.risks.length, 0);
      const todoCount = parsedReports.reduce((sum, item) => sum + item.parsed.todos.length, 0);
      const jobs = [
        `${nowTime} 钉钉群日报同步 · 归集 ${importedCount} 份 · 新增成员 ${newMembers.length} 人`,
        ...parsedReports
          .slice(0, 3)
          .map(
            (item) =>
              `${nowTime} ${item.parsed.authorName} 日报 · ${item.parsed.title.slice(0, 24)}`,
          ),
        ...((fengyi.recent_outputs_json ? JSON.parse(String(fengyi.recent_outputs_json)) : []) as string[]),
      ].slice(0, 6);
      db.prepare(`
        UPDATE ai_agents SET
          tasks_completed_today = tasks_completed_today + ?,
          last_sync_time = ?,
          current_job = ?,
          recent_outputs_json = ?
        WHERE id = 'agent-fengyi'
      `).run(
        importedCount,
        nowTime,
        `每日 09:00 同步钉钉群日报：归集 ${importedCount} 份，新增临时成员 ${newMembers.length} 人，抽取风险 ${riskCount} 条、待办 ${todoCount} 项`,
        JSON.stringify(jobs),
      );
    }

    // Notify lead/members that a new sync happened, keeping dedupe by date.
    if (importedCount > 0 || newMembers.length > 0) {
      const notificationId = `notif-dingtalk-sync-${parsedReports[0]?.parsed.date ?? now.toISOString().slice(0, 10)}`;
      const exists = db.prepare('SELECT id FROM notifications WHERE id = ?').get(notificationId) as
        | { id: string }
        | undefined;
      if (!exists) {
        const count = (db.prepare('SELECT COUNT(*) AS count FROM notifications').get() as { count: number } | undefined)?.count ?? 0;
        db.prepare(`
          INSERT INTO notifications (id, title, description, category, timestamp, read, target_view, target_entity_json, sort_order)
          VALUES (?, ?, ?, 'system', ?, 0, 'reports', NULL, ?)
        `).run(
          notificationId,
          `蜂一同步了 ${importedCount} 份钉钉日报`,
          `新增临时成员 ${newMembers.length} 人${newMembers.length > 0 ? `：${newMembers.map((m) => m.name).join('、')}` : ''}`,
          new Intl.DateTimeFormat('zh-CN', {
            hour: '2-digit',
            minute: '2-digit',
            hour12: false,
            timeZone: 'Asia/Shanghai',
          }).format(now),
          count,
        );
      }
    }

    const memberCount = (db.prepare('SELECT COUNT(*) AS count FROM members').get() as { count: number } | undefined)?.count ?? 0;
    const result: DailyReportSyncResult = {
      status: 'success',
      message: `已从钉钉群「${options.group ?? 'FDE产品工程师'}」归集 ${importedCount} 份日报，新增临时成员 ${newMembers.length} 人`,
      windowStart: since,
      windowEnd,
      reportCount: parsedReports.length,
      importedCount,
      skippedCount,
      newMembers,
      memberCount,
      projectId: parsedReports[0]?.projectId ?? UNKNOWN_PROJECT_ID,
      complete: memberFetch.complete && messageFetch.complete,
    };
    saveSyncState(db, result);
    db.exec('COMMIT');
    return result;
  } catch (error) {
    db.exec('ROLLBACK');
    const message = error instanceof Error ? error.message : String(error);
    const result: DailyReportSyncResult = {
      status: 'failed',
      message: `钉钉日报同步失败：${message}`,
      windowStart: since,
      windowEnd,
      reportCount: 0,
      importedCount: 0,
      skippedCount,
      newMembers,
      memberCount: 0,
      projectId: UNKNOWN_PROJECT_ID,
      complete: false,
      error: message,
    };
    saveSyncState(db, result);
    return result;
  }
}

export function formatSyncStateForUi(db: DatabaseSync): SyncStateRow | null {
  return getSyncState(db);
}
