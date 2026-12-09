import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import { DEFAULT_USER_SETTINGS } from '../config/workspaceConfig';
import {
  INITIAL_AI_AGENTS,
  INITIAL_DAILY_REPORTS,
  INITIAL_DISPATCH_LOGS,
  INITIAL_ISSUES,
  INITIAL_KNOWLEDGE_TOWER_LAYERS,
  INITIAL_MEMBERS,
  INITIAL_MEMBER_DOSSIERS,
  INITIAL_MONTHLY_PERFORMANCE_RECORDS,
  INITIAL_NOTIFICATIONS,
  INITIAL_OKR_NODES,
  INITIAL_PROBATION_PLANS,
  INITIAL_PROJECTS,
  INITIAL_REQUIREMENTS,
  INITIAL_TASKS,
  INITIAL_VACANT_BP_SLOTS,
  INITIAL_WORK_GOALS,
  MOCK_AUTH_ACCOUNTS,
} from '../data/initialFdeState';
import type {
  AiAgentWorker,
  AppNotification,
  AuthUser,
  DailyReportEntry,
  DispatchRecord,
  FdeMember,
  FdeProject,
  FdeTask,
  KnowledgeTowerLayer,
  MemberDossier,
  MemberProbationPlan,
  MonthlyPerformanceRecord,
  OkrCanvasNode,
  ProjectIssue,
  RawRequirement,
  UserSettings,
  VacantBpSlot,
  WorkGoal,
} from '../types/fde';

export interface WorkspaceCollections {
  projects: FdeProject[];
  members: FdeMember[];
  aiAgents: AiAgentWorker[];
  tasks: FdeTask[];
  dailyReports: DailyReportEntry[];
  vacantBpSlots: VacantBpSlot[];
  knowledgeLayers: KnowledgeTowerLayer[];
  dispatchLogs: DispatchRecord[];
  workGoals: WorkGoal[];
  okrNodes: OkrCanvasNode[];
  probationPlans: MemberProbationPlan[];
  requirements: RawRequirement[];
  issues: ProjectIssue[];
  performanceRecords: MonthlyPerformanceRecord[];
  memberDossiers: MemberDossier[];
  notifications: AppNotification[];
}

export const WORKSPACE_COLLECTION_KEYS = [
  'projects',
  'members',
  'aiAgents',
  'tasks',
  'dailyReports',
  'vacantBpSlots',
  'knowledgeLayers',
  'dispatchLogs',
  'workGoals',
  'okrNodes',
  'probationPlans',
  'requirements',
  'issues',
  'performanceRecords',
  'memberDossiers',
  'notifications',
] as const;

export type WorkspaceCollectionKey = (typeof WORKSPACE_COLLECTION_KEYS)[number];

const globalForSqlite = globalThis as typeof globalThis & {
  __fdeSqliteDb?: DatabaseSync;
};

function resolveDbPath(): string {
  const configured = process.env.SQLITE_DB_PATH?.trim();
  if (configured) {
    return path.resolve(configured);
  }
  return path.resolve(process.cwd(), 'data', 'fde.db');
}

function initSchema(db: DatabaseSync): void {
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;

    CREATE TABLE IF NOT EXISTS app_meta (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT,
      password_salt TEXT,
      role TEXT NOT NULL,
      role_label TEXT NOT NULL,
      member_id TEXT,
      department TEXT NOT NULL,
      workspace_name TEXT NOT NULL,
      wecom_bound INTEGER NOT NULL DEFAULT 0,
      phone TEXT,
      title TEXT,
      bio TEXT,
      avatar_color TEXT,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS sessions (
      id TEXT PRIMARY KEY,
      token_hash TEXT NOT NULL UNIQUE,
      user_id TEXT NOT NULL,
      device_label TEXT NOT NULL,
      created_at TEXT NOT NULL,
      last_active_at TEXT NOT NULL,
      expires_at TEXT NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS user_settings (
      user_id TEXT PRIMARY KEY,
      data_json TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS projects (
      id TEXT PRIMARY KEY,
      code TEXT NOT NULL,
      name TEXT NOT NULL,
      client TEXT NOT NULL,
      team_group TEXT NOT NULL,
      zone_name TEXT NOT NULL,
      mineral_type TEXT NOT NULL,
      stage TEXT NOT NULL,
      progress INTEGER NOT NULL,
      target_progress INTEGER NOT NULL,
      monthly_goal_pct INTEGER NOT NULL,
      monthly_goal_target INTEGER NOT NULL,
      knowledge_docs_count INTEGER NOT NULL,
      status TEXT NOT NULL,
      sla_days_left INTEGER NOT NULL,
      blocker_summary TEXT,
      milestones_json TEXT NOT NULL,
      grid_pos_json TEXT NOT NULL,
      velocity_history_json TEXT NOT NULL,
      sort_order INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS members (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      initials TEXT NOT NULL,
      team_group TEXT NOT NULL,
      role TEXT NOT NULL,
      specialty TEXT NOT NULL,
      mode TEXT NOT NULL,
      employment_status TEXT NOT NULL DEFAULT 'active',
      joined_date TEXT,
      resigned_date TEXT,
      mole_title TEXT NOT NULL,
      mole_variant TEXT NOT NULL,
      home_zone TEXT NOT NULL,
      knowledge_contributed INTEGER NOT NULL,
      capacity_hours INTEGER NOT NULL,
      grid_pos_json TEXT NOT NULL,
      zone_box_json TEXT NOT NULL,
      resource_mine_pos_json TEXT NOT NULL,
      resource_mine_name TEXT NOT NULL,
      primary_knowledge_layer_id TEXT NOT NULL,
      throughput_history_json TEXT NOT NULL,
      sort_order INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS ai_agents (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      code TEXT NOT NULL,
      role TEXT NOT NULL,
      domain TEXT NOT NULL,
      variant TEXT NOT NULL,
      status TEXT NOT NULL,
      efficiency_pct INTEGER NOT NULL,
      tasks_completed_today INTEGER NOT NULL,
      pending_queue INTEGER NOT NULL,
      avg_latency_sec REAL NOT NULL,
      last_sync_time TEXT NOT NULL,
      current_job TEXT NOT NULL,
      recent_outputs_json TEXT NOT NULL,
      accent_hex TEXT NOT NULL,
      grid_pos_json TEXT NOT NULL,
      linked_entity_type TEXT NOT NULL,
      linked_entity_ids_json TEXT NOT NULL,
      sort_order INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS tasks (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      task_type TEXT,
      status TEXT,
      project_id TEXT NOT NULL,
      goal_id TEXT,
      source_requirement_id TEXT,
      source_requirement_code TEXT,
      assignee_id TEXT NOT NULL,
      hours REAL NOT NULL,
      priority TEXT NOT NULL,
      progress INTEGER NOT NULL,
      due_date TEXT,
      description TEXT,
      category TEXT NOT NULL,
      is_bottleneck INTEGER NOT NULL DEFAULT 0,
      blocker_note TEXT,
      sort_order INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS daily_reports (
      id TEXT PRIMARY KEY,
      date TEXT NOT NULL,
      time TEXT NOT NULL,
      author_type TEXT,
      member_id TEXT NOT NULL,
      project_id TEXT NOT NULL,
      summary TEXT NOT NULL,
      monthly_goal_delta INTEGER NOT NULL,
      risks_json TEXT NOT NULL,
      todos_json TEXT NOT NULL,
      knowledge_docs_json TEXT NOT NULL,
      raw_text TEXT,
      sort_order INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS vacant_bp_slots (
      id TEXT PRIMARY KEY,
      department TEXT NOT NULL,
      status_label TEXT NOT NULL,
      covered_by_member_id TEXT,
      priority_note TEXT NOT NULL,
      sort_order INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS knowledge_layers (
      id TEXT PRIMARY KEY,
      floor_number INTEGER NOT NULL,
      name TEXT NOT NULL,
      subtitle TEXT NOT NULL,
      accent_color TEXT NOT NULL,
      top_color TEXT NOT NULL,
      south_color TEXT NOT NULL,
      east_color TEXT NOT NULL,
      access_frequency INTEGER NOT NULL,
      min_target_items INTEGER NOT NULL,
      items_json TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS dispatch_logs (
      id TEXT PRIMARY KEY,
      timestamp TEXT NOT NULL,
      task_id TEXT NOT NULL,
      task_title TEXT NOT NULL,
      project_name TEXT NOT NULL,
      from_member_id TEXT NOT NULL,
      from_member_name TEXT NOT NULL,
      to_member_id TEXT NOT NULL,
      to_member_name TEXT NOT NULL,
      hours_moved REAL NOT NULL,
      reason TEXT NOT NULL,
      reverted INTEGER NOT NULL DEFAULT 0,
      sort_order INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS work_goals (
      id TEXT PRIMARY KEY,
      cadence TEXT NOT NULL,
      period_key TEXT NOT NULL,
      period_label TEXT NOT NULL,
      title TEXT NOT NULL,
      target_label TEXT NOT NULL,
      owner_type TEXT NOT NULL,
      owner_id TEXT NOT NULL,
      project_id TEXT,
      parent_monthly_goal_id TEXT,
      priority TEXT NOT NULL,
      status TEXT NOT NULL,
      progress_pct INTEGER NOT NULL,
      due_date TEXT NOT NULL,
      key_results_json TEXT NOT NULL,
      source_requirement_id TEXT,
      source_requirement_code TEXT,
      sort_order INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS okr_nodes (
      id TEXT PRIMARY KEY,
      level TEXT NOT NULL,
      parent_id TEXT,
      period_year INTEGER NOT NULL,
      department TEXT,
      owner_member_id TEXT,
      title TEXT NOT NULL,
      status TEXT NOT NULL,
      progress_pct INTEGER NOT NULL,
      key_results_json TEXT NOT NULL,
      kpis_json TEXT NOT NULL,
      linked_requirement_ids_json TEXT NOT NULL,
      position_json TEXT NOT NULL,
      sort_order INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS probation_plans (
      member_id TEXT PRIMARY KEY,
      enabled INTEGER NOT NULL,
      start_date TEXT NOT NULL,
      end_date TEXT NOT NULL,
      stage_label TEXT NOT NULL,
      target_rank TEXT NOT NULL,
      mentor_member_id TEXT NOT NULL,
      assessment_gate TEXT NOT NULL,
      sort_order INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS requirements (
      id TEXT PRIMARY KEY,
      code TEXT NOT NULL,
      title TEXT NOT NULL,
      raw_description TEXT NOT NULL,
      requester_name TEXT NOT NULL,
      requester_dept TEXT NOT NULL,
      source_channel TEXT NOT NULL,
      owner_member_id TEXT NOT NULL,
      project_id TEXT,
      priority TEXT NOT NULL,
      status TEXT NOT NULL,
      received_date TEXT NOT NULL,
      expected_due_date TEXT,
      planned_goal_ids_json TEXT NOT NULL,
      planned_task_ids_json TEXT NOT NULL,
      notes TEXT,
      sort_order INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS issues (
      id TEXT PRIMARY KEY,
      code TEXT NOT NULL,
      kind TEXT NOT NULL,
      title TEXT NOT NULL,
      description TEXT NOT NULL,
      target_module TEXT NOT NULL,
      target_file_path TEXT,
      repo_url TEXT NOT NULL,
      target_branch TEXT NOT NULL,
      feature_branch TEXT NOT NULL,
      proposed_change TEXT,
      commit_sha TEXT,
      pr_number INTEGER,
      repo_sync_status TEXT NOT NULL,
      status TEXT NOT NULL,
      priority TEXT NOT NULL,
      author_name TEXT NOT NULL,
      author_member_id TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      comments_json TEXT NOT NULL,
      sort_order INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS issue_sync_events (
      id TEXT PRIMARY KEY,
      issue_id TEXT NOT NULL,
      action TEXT NOT NULL,
      from_status TEXT,
      to_status TEXT NOT NULL,
      external_id TEXT,
      external_url TEXT,
      actor TEXT,
      error TEXT,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS performance_records (
      id TEXT PRIMARY KEY,
      month TEXT NOT NULL,
      member_id TEXT NOT NULL,
      status TEXT NOT NULL,
      self_json TEXT NOT NULL,
      manager_json TEXT NOT NULL,
      business_json TEXT NOT NULL,
      calibration_note TEXT,
      sort_order INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS member_dossiers (
      member_id TEXT PRIMARY KEY,
      initial_profile_json TEXT NOT NULL,
      current_rank TEXT NOT NULL,
      target_rank TEXT NOT NULL,
      target_promotion_window TEXT NOT NULL,
      specialty_direction TEXT NOT NULL,
      capability_gaps_json TEXT NOT NULL,
      mentor_name TEXT NOT NULL,
      mentor_role TEXT NOT NULL,
      mentoring_cadence TEXT NOT NULL,
      study_plan_json TEXT NOT NULL,
      practical_plan_json TEXT NOT NULL,
      achievements_json TEXT NOT NULL,
      evaluations_json TEXT NOT NULL,
      crystal_records_json TEXT NOT NULL,
      sort_order INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS notifications (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      description TEXT NOT NULL,
      category TEXT NOT NULL,
      timestamp TEXT NOT NULL,
      read INTEGER NOT NULL DEFAULT 0,
      target_view TEXT NOT NULL,
      target_entity_json TEXT,
      sort_order INTEGER NOT NULL DEFAULT 0
    );
  `);
}

function generateMcpToken(): string {
  return `fde_pat_${crypto.randomBytes(16).toString('hex')}`;
}

function writeProjects(db: DatabaseSync, items: FdeProject[]): void {
  db.prepare('DELETE FROM projects').run();
  const stmt = db.prepare(`
    INSERT INTO projects (
      id, code, name, client, team_group, zone_name, mineral_type, stage,
      progress, target_progress, monthly_goal_pct, monthly_goal_target,
      knowledge_docs_count, status, sla_days_left, blocker_summary,
      milestones_json, grid_pos_json, velocity_history_json, sort_order
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  items.forEach((p, idx) => {
    stmt.run(
      p.id,
      p.code,
      p.name,
      p.client,
      p.teamGroup,
      p.zoneName,
      p.mineralType,
      p.stage,
      p.progress,
      p.targetProgress,
      p.monthlyGoalPct,
      p.monthlyGoalTarget,
      p.knowledgeDocsCount,
      p.status,
      p.slaDaysLeft,
      p.blockerSummary ?? null,
      JSON.stringify(p.milestones ?? []),
      JSON.stringify(p.gridPos),
      JSON.stringify(p.velocityHistory ?? []),
      idx,
    );
  });
}

function writeMembers(db: DatabaseSync, items: FdeMember[]): void {
  db.prepare('DELETE FROM members').run();
  const stmt = db.prepare(`
    INSERT INTO members (
      id, name, initials, team_group, role, specialty, mode, employment_status,
      joined_date, resigned_date, mole_title, mole_variant, home_zone,
      knowledge_contributed, capacity_hours, grid_pos_json, zone_box_json,
      resource_mine_pos_json, resource_mine_name, primary_knowledge_layer_id,
      throughput_history_json, sort_order
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  items.forEach((m, idx) => {
    stmt.run(
      m.id,
      m.name,
      m.initials,
      m.teamGroup,
      m.role,
      m.specialty,
      m.mode,
      m.employmentStatus ?? 'active',
      m.joinedDate ?? null,
      m.resignedDate ?? null,
      m.moleTitle,
      m.moleVariant,
      m.homeZone,
      m.knowledgeContributed,
      m.capacityHours,
      JSON.stringify(m.gridPos),
      JSON.stringify(m.zoneBox),
      JSON.stringify(m.resourceMinePos),
      m.resourceMineName,
      m.primaryKnowledgeLayerId,
      JSON.stringify(m.throughputHistory ?? []),
      idx,
    );
  });
}

function writeAiAgents(db: DatabaseSync, items: AiAgentWorker[]): void {
  db.prepare('DELETE FROM ai_agents').run();
  const stmt = db.prepare(`
    INSERT INTO ai_agents (
      id, name, code, role, domain, variant, status, efficiency_pct,
      tasks_completed_today, pending_queue, avg_latency_sec, last_sync_time,
      current_job, recent_outputs_json, accent_hex, grid_pos_json,
      linked_entity_type, linked_entity_ids_json, sort_order
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  items.forEach((a, idx) => {
    stmt.run(
      a.id,
      a.name,
      a.code,
      a.role,
      a.domain,
      a.variant,
      a.status,
      a.efficiencyPct,
      a.tasksCompletedToday,
      a.pendingQueue,
      a.avgLatencySec,
      a.lastSyncTime,
      a.currentJob,
      JSON.stringify(a.recentOutputs ?? []),
      a.accentHex,
      JSON.stringify(a.gridPos),
      a.linkedEntityType,
      JSON.stringify(a.linkedEntityIds ?? []),
      idx,
    );
  });
}

function writeTasks(db: DatabaseSync, items: FdeTask[]): void {
  db.prepare('DELETE FROM tasks').run();
  const stmt = db.prepare(`
    INSERT INTO tasks (
      id, title, task_type, status, project_id, goal_id, source_requirement_id,
      source_requirement_code, assignee_id, hours, priority, progress,
      due_date, description, category, is_bottleneck, blocker_note, sort_order
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  items.forEach((t, idx) => {
    stmt.run(
      t.id,
      t.title,
      t.taskType ?? null,
      t.status ?? null,
      t.projectId ?? '',
      t.goalId ?? null,
      t.sourceRequirementId ?? null,
      t.sourceRequirementCode ?? null,
      t.assigneeId,
      t.hours,
      t.priority,
      t.progress,
      t.dueDate ?? null,
      t.description ?? null,
      t.category,
      t.isBottleneck ? 1 : 0,
      t.blockerNote ?? null,
      idx,
    );
  });
}

function writeDailyReports(db: DatabaseSync, items: DailyReportEntry[]): void {
  db.prepare('DELETE FROM daily_reports').run();
  const stmt = db.prepare(`
    INSERT INTO daily_reports (
      id, date, time, author_type, member_id, project_id, summary,
      monthly_goal_delta, risks_json, todos_json, knowledge_docs_json, raw_text, sort_order
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  items.forEach((r, idx) => {
    stmt.run(
      r.id,
      r.date,
      r.time,
      r.authorType ?? 'member',
      r.memberId,
      r.projectId,
      r.summary,
      r.monthlyGoalDelta,
      JSON.stringify(r.risks ?? []),
      JSON.stringify(r.todos ?? []),
      JSON.stringify(r.knowledgeDocs ?? []),
      r.rawText ?? null,
      idx,
    );
  });
}

function writeVacantBpSlots(db: DatabaseSync, items: VacantBpSlot[]): void {
  db.prepare('DELETE FROM vacant_bp_slots').run();
  const stmt = db.prepare(`
    INSERT INTO vacant_bp_slots (
      id, department, status_label, covered_by_member_id, priority_note, sort_order
    ) VALUES (?, ?, ?, ?, ?, ?)
  `);
  items.forEach((s, idx) => {
    stmt.run(
      s.id,
      s.department,
      s.statusLabel,
      s.coveredByMemberId ?? null,
      s.priorityNote,
      idx,
    );
  });
}

function writeKnowledgeLayers(db: DatabaseSync, items: KnowledgeTowerLayer[]): void {
  db.prepare('DELETE FROM knowledge_layers').run();
  const stmt = db.prepare(`
    INSERT INTO knowledge_layers (
      id, floor_number, name, subtitle, accent_color, top_color, south_color,
      east_color, access_frequency, min_target_items, items_json
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  items.forEach((l) => {
    stmt.run(
      l.id,
      l.floorNumber,
      l.name,
      l.subtitle,
      l.accentColor,
      l.topColor,
      l.southColor,
      l.eastColor,
      l.accessFrequency,
      l.minTargetItems,
      JSON.stringify(l.items ?? []),
    );
  });
}

function writeDispatchLogs(db: DatabaseSync, items: DispatchRecord[]): void {
  db.prepare('DELETE FROM dispatch_logs').run();
  const stmt = db.prepare(`
    INSERT INTO dispatch_logs (
      id, timestamp, task_id, task_title, project_name, from_member_id,
      from_member_name, to_member_id, to_member_name, hours_moved, reason, reverted, sort_order
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  items.forEach((d, idx) => {
    stmt.run(
      d.id,
      d.timestamp,
      d.taskId,
      d.taskTitle,
      d.projectName,
      d.fromMemberId,
      d.fromMemberName,
      d.toMemberId,
      d.toMemberName,
      d.hoursMoved,
      d.reason,
      d.reverted ? 1 : 0,
      idx,
    );
  });
}

function writeWorkGoals(db: DatabaseSync, items: WorkGoal[]): void {
  db.prepare('DELETE FROM work_goals').run();
  const stmt = db.prepare(`
    INSERT INTO work_goals (
      id, cadence, period_key, period_label, title, target_label, owner_type,
      owner_id, project_id, parent_monthly_goal_id, priority, status,
      progress_pct, due_date, key_results_json, source_requirement_id,
      source_requirement_code, sort_order
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  items.forEach((g, idx) => {
    stmt.run(
      g.id,
      g.cadence,
      g.periodKey,
      g.periodLabel,
      g.title,
      g.targetLabel,
      g.ownerType,
      g.ownerId,
      g.projectId ?? null,
      g.parentMonthlyGoalId ?? null,
      g.priority,
      g.status,
      g.progressPct,
      g.dueDate,
      JSON.stringify(g.keyResults ?? []),
      g.sourceRequirementId ?? null,
      g.sourceRequirementCode ?? null,
      idx,
    );
  });
}

function writeOkrNodes(db: DatabaseSync, items: OkrCanvasNode[]): void {
  db.prepare('DELETE FROM okr_nodes').run();
  const stmt = db.prepare(`
    INSERT INTO okr_nodes (
      id, level, parent_id, period_year, department, owner_member_id,
      title, status, progress_pct, key_results_json, kpis_json,
      linked_requirement_ids_json, position_json, sort_order
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  items.forEach((n, idx) => {
    stmt.run(
      n.id,
      n.level,
      n.parentId ?? null,
      n.periodYear,
      n.department ?? null,
      n.ownerMemberId ?? null,
      n.title,
      n.status,
      n.progressPct,
      JSON.stringify(n.keyResults ?? []),
      JSON.stringify(n.kpis ?? []),
      JSON.stringify(n.linkedRequirementIds ?? []),
      JSON.stringify(n.position),
      idx,
    );
  });
}

function writeProbationPlans(db: DatabaseSync, items: MemberProbationPlan[]): void {
  db.prepare('DELETE FROM probation_plans').run();
  const stmt = db.prepare(`
    INSERT INTO probation_plans (
      member_id, enabled, start_date, end_date, stage_label, target_rank,
      mentor_member_id, assessment_gate, sort_order
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  items.forEach((p, idx) => {
    stmt.run(
      p.memberId,
      p.enabled ? 1 : 0,
      p.startDate,
      p.endDate,
      p.stageLabel,
      p.targetRank,
      p.mentorMemberId,
      p.assessmentGate,
      idx,
    );
  });
}

function writeRequirements(db: DatabaseSync, items: RawRequirement[]): void {
  db.prepare('DELETE FROM requirements').run();
  const stmt = db.prepare(`
    INSERT INTO requirements (
      id, code, title, raw_description, requester_name, requester_dept,
      source_channel, owner_member_id, project_id, priority, status,
      received_date, expected_due_date, planned_goal_ids_json,
      planned_task_ids_json, notes, sort_order
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  items.forEach((r, idx) => {
    stmt.run(
      r.id,
      r.code,
      r.title,
      r.rawDescription,
      r.requesterName,
      r.requesterDept,
      r.sourceChannel,
      r.ownerMemberId,
      r.projectId ?? null,
      r.priority,
      r.status,
      r.receivedDate,
      r.expectedDueDate ?? null,
      JSON.stringify(r.plannedGoalIds ?? []),
      JSON.stringify(r.plannedTaskIds ?? []),
      r.notes ?? null,
      idx,
    );
  });
}

function writeIssues(db: DatabaseSync, items: ProjectIssue[]): void {
  db.prepare('DELETE FROM issues').run();
  const stmt = db.prepare(`
    INSERT INTO issues (
      id, code, kind, title, description, target_module, target_file_path,
      repo_url, target_branch, feature_branch, proposed_change, commit_sha,
      pr_number, repo_sync_status, status, priority, author_name,
      author_member_id, created_at, updated_at, comments_json, sort_order
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  items.forEach((i, idx) => {
    stmt.run(
      i.id,
      i.code,
      i.kind,
      i.title,
      i.description,
      i.targetModule,
      i.targetFilePath ?? null,
      i.repoUrl,
      i.targetBranch,
      i.featureBranch,
      i.proposedChange ?? null,
      i.commitSha ?? null,
      i.prNumber ?? null,
      i.repoSyncStatus,
      i.status,
      i.priority,
      i.authorName,
      i.authorMemberId ?? null,
      i.createdAt,
      i.updatedAt,
      JSON.stringify(i.comments ?? []),
      idx,
    );
  });
}

function writePerformanceRecords(
  db: DatabaseSync,
  items: MonthlyPerformanceRecord[],
): void {
  db.prepare('DELETE FROM performance_records').run();
  const stmt = db.prepare(`
    INSERT INTO performance_records (
      id, month, member_id, status, self_json, manager_json,
      business_json, calibration_note, sort_order
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  items.forEach((r, idx) => {
    stmt.run(
      r.id,
      r.month,
      r.memberId,
      r.status,
      JSON.stringify(r.self),
      JSON.stringify(r.manager),
      JSON.stringify(r.business),
      r.calibrationNote ?? null,
      idx,
    );
  });
}

function writeMemberDossiers(db: DatabaseSync, items: MemberDossier[]): void {
  db.prepare('DELETE FROM member_dossiers').run();
  const stmt = db.prepare(`
    INSERT INTO member_dossiers (
      member_id, initial_profile_json, current_rank, target_rank,
      target_promotion_window, specialty_direction, capability_gaps_json,
      mentor_name, mentor_role, mentoring_cadence, study_plan_json,
      practical_plan_json, achievements_json, evaluations_json,
      crystal_records_json, sort_order
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  items.forEach((d, idx) => {
    stmt.run(
      d.memberId,
      JSON.stringify(d.initialProfile),
      d.currentRank,
      d.targetRank,
      d.targetPromotionWindow,
      d.specialtyDirection,
      JSON.stringify(d.capabilityGaps ?? []),
      d.mentorName,
      d.mentorRole,
      d.mentoringCadence,
      JSON.stringify(d.studyPlan ?? []),
      JSON.stringify(d.practicalPlan ?? []),
      JSON.stringify(d.achievements ?? []),
      JSON.stringify(d.evaluations ?? []),
      JSON.stringify(d.crystalRecords ?? []),
      idx,
    );
  });
}

function writeNotifications(db: DatabaseSync, items: AppNotification[]): void {
  db.prepare('DELETE FROM notifications').run();
  const stmt = db.prepare(`
    INSERT INTO notifications (
      id, title, description, category, timestamp, read,
      target_view, target_entity_json, sort_order
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  items.forEach((n, idx) => {
    stmt.run(
      n.id,
      n.title,
      n.description,
      n.category,
      n.timestamp,
      n.read ? 1 : 0,
      n.targetView,
      n.targetEntity ? JSON.stringify(n.targetEntity) : null,
      idx,
    );
  });
}

function seedWorkspaceCollections(db: DatabaseSync): void {
  writeProjects(db, INITIAL_PROJECTS);
  writeMembers(db, INITIAL_MEMBERS);
  writeAiAgents(db, INITIAL_AI_AGENTS);
  writeTasks(db, INITIAL_TASKS);
  writeDailyReports(db, INITIAL_DAILY_REPORTS);
  writeVacantBpSlots(db, INITIAL_VACANT_BP_SLOTS);
  writeKnowledgeLayers(db, INITIAL_KNOWLEDGE_TOWER_LAYERS);
  writeDispatchLogs(db, INITIAL_DISPATCH_LOGS);
  writeWorkGoals(db, INITIAL_WORK_GOALS);
  writeOkrNodes(db, INITIAL_OKR_NODES);
  writeProbationPlans(db, INITIAL_PROBATION_PLANS);
  writeRequirements(db, INITIAL_REQUIREMENTS);
  writeIssues(db, INITIAL_ISSUES);
  writePerformanceRecords(db, INITIAL_MONTHLY_PERFORMANCE_RECORDS);
  writeMemberDossiers(db, INITIAL_MEMBER_DOSSIERS);
  writeNotifications(db, INITIAL_NOTIFICATIONS);
}

function seedUsersIfNeeded(db: DatabaseSync): void {
  const existingCountRow = db
    .prepare('SELECT COUNT(*) AS cnt FROM users')
    .get() as { cnt: number };
  if (existingCountRow.cnt > 0) return;

  const insertUser = db.prepare(`
    INSERT INTO users (
      id, name, email, password_hash, password_salt, role, role_label,
      member_id, department, workspace_name, wecom_bound, phone, title,
      bio, avatar_color, created_at
    ) VALUES (?, ?, ?, NULL, NULL, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const insertSettings = db.prepare(`
    INSERT INTO user_settings (user_id, data_json, updated_at) VALUES (?, ?, ?)
  `);
  const now = new Date().toISOString();

  MOCK_AUTH_ACCOUNTS.forEach((acc: AuthUser) => {
    insertUser.run(
      acc.id,
      acc.name,
      acc.email.toLowerCase(),
      acc.role,
      acc.roleLabel,
      acc.memberId ?? null,
      acc.department,
      acc.workspaceName,
      acc.wecomBound ? 1 : 0,
      acc.phone ?? null,
      acc.title ?? null,
      acc.bio ?? null,
      acc.avatarColor ?? '#0f172a',
      now,
    );
    const settings: UserSettings = {
      ...DEFAULT_USER_SETTINGS,
      mcpPersonalToken: generateMcpToken(),
    };
    insertSettings.run(acc.id, JSON.stringify(settings), now);
  });
}

export function getDb(): DatabaseSync {
  if (globalForSqlite.__fdeSqliteDb) {
    return globalForSqlite.__fdeSqliteDb;
  }

  const dbPath = resolveDbPath();
  fs.mkdirSync(path.dirname(dbPath), { recursive: true });

  const db = new DatabaseSync(dbPath);
  initSchema(db);
  const issueColumns = db.prepare('PRAGMA table_info(issues)').all() as Array<{ name: string }>;
  if (!issueColumns.some((column) => column.name === 'commit_sha')) db.exec('ALTER TABLE issues ADD COLUMN commit_sha TEXT');
  if (!issueColumns.some((column) => column.name === 'pr_number')) db.exec('ALTER TABLE issues ADD COLUMN pr_number INTEGER');

  const seededRow = db
    .prepare("SELECT value FROM app_meta WHERE key = 'seeded_v1'")
    .get() as { value: string } | undefined;

  if (!seededRow || seededRow.value !== '1') {
    db.exec('BEGIN IMMEDIATE');
    try {
      seedWorkspaceCollections(db);
      seedUsersIfNeeded(db);
      db.prepare(
        "INSERT OR REPLACE INTO app_meta (key, value) VALUES ('seeded_v1', '1')",
      ).run();
      db.exec('COMMIT');
    } catch (err) {
      db.exec('ROLLBACK');
      throw err;
    }
  } else {
    seedUsersIfNeeded(db);
    db.prepare(
      "UPDATE issues SET repo_url = 'https://github.com/huasheng718/FDE-ds.git' WHERE repo_url = 'git@code.fde-workbench.internal:fde/fde-ops-cockpit.git'",
    ).run();
  }

  globalForSqlite.__fdeSqliteDb = db;
  return db;
}

export function resetWorkspaceInDb(): WorkspaceCollections {
  const db = getDb();
  db.exec('BEGIN IMMEDIATE');
  try {
    seedWorkspaceCollections(db);
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
  return getWorkspaceSnapshot();
}

export function getWorkspaceSnapshot(): WorkspaceCollections {
  const db = getDb();

  const projects = (
    db.prepare('SELECT * FROM projects ORDER BY sort_order ASC').all() as Array<
      Record<string, unknown>
    >
  ).map((r) => ({
    id: String(r.id),
    code: String(r.code),
    name: String(r.name),
    client: String(r.client),
    teamGroup: r.team_group as FdeProject['teamGroup'],
    zoneName: String(r.zone_name),
    mineralType: String(r.mineral_type),
    stage: r.stage as FdeProject['stage'],
    progress: Number(r.progress),
    targetProgress: Number(r.target_progress),
    monthlyGoalPct: Number(r.monthly_goal_pct),
    monthlyGoalTarget: Number(r.monthly_goal_target),
    knowledgeDocsCount: Number(r.knowledge_docs_count),
    status: r.status as FdeProject['status'],
    slaDaysLeft: Number(r.sla_days_left),
    blockerSummary: r.blocker_summary ? String(r.blocker_summary) : undefined,
    milestones: JSON.parse(String(r.milestones_json)),
    gridPos: JSON.parse(String(r.grid_pos_json)),
    velocityHistory: JSON.parse(String(r.velocity_history_json)),
  })) as FdeProject[];

  const members = (
    db.prepare('SELECT * FROM members ORDER BY sort_order ASC').all() as Array<
      Record<string, unknown>
    >
  ).map((r) => ({
    id: String(r.id),
    name: String(r.name),
    initials: String(r.initials),
    teamGroup: r.team_group as FdeMember['teamGroup'],
    role: String(r.role),
    specialty: String(r.specialty),
    mode: r.mode as FdeMember['mode'],
    employmentStatus: (r.employment_status as FdeMember['employmentStatus']) ?? 'active',
    joinedDate: r.joined_date ? String(r.joined_date) : undefined,
    resignedDate: r.resigned_date ? String(r.resigned_date) : undefined,
    moleTitle: String(r.mole_title),
    moleVariant: r.mole_variant as FdeMember['moleVariant'],
    homeZone: String(r.home_zone),
    knowledgeContributed: Number(r.knowledge_contributed),
    capacityHours: Number(r.capacity_hours),
    gridPos: JSON.parse(String(r.grid_pos_json)),
    zoneBox: JSON.parse(String(r.zone_box_json)),
    resourceMinePos: JSON.parse(String(r.resource_mine_pos_json)),
    resourceMineName: String(r.resource_mine_name),
    primaryKnowledgeLayerId: r.primary_knowledge_layer_id as FdeMember['primaryKnowledgeLayerId'],
    throughputHistory: JSON.parse(String(r.throughput_history_json)),
  })) as FdeMember[];

  const aiAgents = (
    db.prepare('SELECT * FROM ai_agents ORDER BY sort_order ASC').all() as Array<
      Record<string, unknown>
    >
  ).map((r) => ({
    id: String(r.id),
    name: String(r.name),
    code: String(r.code),
    role: String(r.role),
    domain: r.domain as AiAgentWorker['domain'],
    variant: r.variant as AiAgentWorker['variant'],
    status: r.status as AiAgentWorker['status'],
    efficiencyPct: Number(r.efficiency_pct),
    tasksCompletedToday: Number(r.tasks_completed_today),
    pendingQueue: Number(r.pending_queue),
    avgLatencySec: Number(r.avg_latency_sec),
    lastSyncTime: String(r.last_sync_time),
    currentJob: String(r.current_job),
    recentOutputs: JSON.parse(String(r.recent_outputs_json)),
    accentHex: String(r.accent_hex),
    gridPos: JSON.parse(String(r.grid_pos_json)),
    linkedEntityType: r.linked_entity_type as AiAgentWorker['linkedEntityType'],
    linkedEntityIds: JSON.parse(String(r.linked_entity_ids_json)),
  })) as AiAgentWorker[];

  const tasks = (
    db.prepare('SELECT * FROM tasks ORDER BY sort_order ASC').all() as Array<
      Record<string, unknown>
    >
  ).map((r) => ({
    id: String(r.id),
    title: String(r.title),
    taskType: r.task_type ? (String(r.task_type) as FdeTask['taskType']) : undefined,
    status: r.status ? (String(r.status) as FdeTask['status']) : undefined,
    projectId: String(r.project_id),
    goalId: r.goal_id ? String(r.goal_id) : undefined,
    sourceRequirementId: r.source_requirement_id ? String(r.source_requirement_id) : undefined,
    sourceRequirementCode: r.source_requirement_code ? String(r.source_requirement_code) : undefined,
    assigneeId: String(r.assignee_id),
    hours: Number(r.hours),
    priority: r.priority as FdeTask['priority'],
    progress: Number(r.progress),
    dueDate: r.due_date ? String(r.due_date) : undefined,
    description: r.description ? String(r.description) : undefined,
    category: r.category as FdeTask['category'],
    isBottleneck: Boolean(r.is_bottleneck),
    blockerNote: r.blocker_note ? String(r.blocker_note) : undefined,
  })) as FdeTask[];

  const dailyReports = (
    db.prepare('SELECT * FROM daily_reports ORDER BY sort_order ASC').all() as Array<
      Record<string, unknown>
    >
  ).map((r) => ({
    id: String(r.id),
    date: String(r.date),
    time: String(r.time),
    authorType: (r.author_type as DailyReportEntry['authorType']) ?? 'member',
    memberId: String(r.member_id),
    projectId: String(r.project_id),
    summary: String(r.summary),
    monthlyGoalDelta: Number(r.monthly_goal_delta),
    risks: JSON.parse(String(r.risks_json)),
    todos: JSON.parse(String(r.todos_json)),
    knowledgeDocs: JSON.parse(String(r.knowledge_docs_json)),
    rawText: r.raw_text ? String(r.raw_text) : undefined,
  })) as DailyReportEntry[];

  const vacantBpSlots = (
    db.prepare('SELECT * FROM vacant_bp_slots ORDER BY sort_order ASC').all() as Array<
      Record<string, unknown>
    >
  ).map((r) => ({
    id: String(r.id),
    department: String(r.department),
    statusLabel: String(r.status_label),
    coveredByMemberId: r.covered_by_member_id ? String(r.covered_by_member_id) : undefined,
    priorityNote: String(r.priority_note),
  })) as VacantBpSlot[];

  const knowledgeLayers = (
    db
      .prepare('SELECT * FROM knowledge_layers ORDER BY floor_number DESC')
      .all() as Array<Record<string, unknown>>
  ).map((r) => ({
    id: r.id as KnowledgeTowerLayer['id'],
    floorNumber: Number(r.floor_number),
    name: String(r.name),
    subtitle: String(r.subtitle),
    accentColor: String(r.accent_color),
    topColor: String(r.top_color),
    southColor: String(r.south_color),
    eastColor: String(r.east_color),
    accessFrequency: Number(r.access_frequency),
    minTargetItems: Number(r.min_target_items),
    items: JSON.parse(String(r.items_json)),
  })) as KnowledgeTowerLayer[];

  const dispatchLogs = (
    db.prepare('SELECT * FROM dispatch_logs ORDER BY sort_order ASC').all() as Array<
      Record<string, unknown>
    >
  ).map((r) => ({
    id: String(r.id),
    timestamp: String(r.timestamp),
    taskId: String(r.task_id),
    taskTitle: String(r.task_title),
    projectName: String(r.project_name),
    fromMemberId: String(r.from_member_id),
    fromMemberName: String(r.from_member_name),
    toMemberId: String(r.to_member_id),
    toMemberName: String(r.to_member_name),
    hoursMoved: Number(r.hours_moved),
    reason: String(r.reason),
    reverted: Boolean(r.reverted),
  })) as DispatchRecord[];

  const workGoals = (
    db.prepare('SELECT * FROM work_goals ORDER BY sort_order ASC').all() as Array<
      Record<string, unknown>
    >
  ).map((r) => ({
    id: String(r.id),
    cadence: r.cadence as WorkGoal['cadence'],
    periodKey: String(r.period_key),
    periodLabel: String(r.period_label),
    title: String(r.title),
    targetLabel: String(r.target_label),
    ownerType: r.owner_type as WorkGoal['ownerType'],
    ownerId: String(r.owner_id),
    projectId: r.project_id ? String(r.project_id) : undefined,
    parentMonthlyGoalId: r.parent_monthly_goal_id ? String(r.parent_monthly_goal_id) : undefined,
    priority: r.priority as WorkGoal['priority'],
    status: r.status as WorkGoal['status'],
    progressPct: Number(r.progress_pct),
    dueDate: String(r.due_date),
    keyResults: JSON.parse(String(r.key_results_json)),
    sourceRequirementId: r.source_requirement_id ? String(r.source_requirement_id) : undefined,
    sourceRequirementCode: r.source_requirement_code ? String(r.source_requirement_code) : undefined,
  })) as WorkGoal[];

  const okrNodes = (
    db.prepare('SELECT * FROM okr_nodes ORDER BY sort_order ASC').all() as Array<
      Record<string, unknown>
    >
  ).map((r) => ({
    id: String(r.id),
    level: r.level as OkrCanvasNode['level'],
    parentId: r.parent_id ? String(r.parent_id) : undefined,
    periodYear: Number(r.period_year),
    department: r.department ? (String(r.department) as OkrCanvasNode['department']) : undefined,
    ownerMemberId: r.owner_member_id ? String(r.owner_member_id) : undefined,
    title: String(r.title),
    status: r.status as OkrCanvasNode['status'],
    progressPct: Number(r.progress_pct),
    keyResults: JSON.parse(String(r.key_results_json)),
    kpis: JSON.parse(String(r.kpis_json)),
    linkedRequirementIds: JSON.parse(String(r.linked_requirement_ids_json)),
    position: JSON.parse(String(r.position_json)),
  })) as OkrCanvasNode[];

  const probationPlans = (
    db.prepare('SELECT * FROM probation_plans ORDER BY sort_order ASC').all() as Array<
      Record<string, unknown>
    >
  ).map((r) => ({
    memberId: String(r.member_id),
    enabled: Boolean(r.enabled),
    startDate: String(r.start_date),
    endDate: String(r.end_date),
    stageLabel: String(r.stage_label),
    targetRank: String(r.target_rank),
    mentorMemberId: String(r.mentor_member_id),
    assessmentGate: String(r.assessment_gate),
  })) as MemberProbationPlan[];

  const requirements = (
    db.prepare('SELECT * FROM requirements ORDER BY sort_order ASC').all() as Array<
      Record<string, unknown>
    >
  ).map((r) => ({
    id: String(r.id),
    code: String(r.code),
    title: String(r.title),
    rawDescription: String(r.raw_description),
    requesterName: String(r.requester_name),
    requesterDept: String(r.requester_dept),
    sourceChannel: r.source_channel as RawRequirement['sourceChannel'],
    ownerMemberId: String(r.owner_member_id),
    projectId: r.project_id ? String(r.project_id) : undefined,
    priority: r.priority as RawRequirement['priority'],
    status: r.status as RawRequirement['status'],
    receivedDate: String(r.received_date),
    expectedDueDate: r.expected_due_date ? String(r.expected_due_date) : undefined,
    plannedGoalIds: JSON.parse(String(r.planned_goal_ids_json)),
    plannedTaskIds: JSON.parse(String(r.planned_task_ids_json)),
    notes: r.notes ? String(r.notes) : undefined,
  })) as RawRequirement[];

  const issues = (
    db.prepare('SELECT * FROM issues ORDER BY sort_order ASC').all() as Array<
      Record<string, unknown>
    >
  ).map((r) => ({
    id: String(r.id),
    code: String(r.code),
    kind: r.kind as ProjectIssue['kind'],
    title: String(r.title),
    description: String(r.description),
    targetModule: String(r.target_module),
    targetFilePath: r.target_file_path ? String(r.target_file_path) : undefined,
    repoUrl: String(r.repo_url),
    targetBranch: String(r.target_branch),
    featureBranch: String(r.feature_branch),
    proposedChange: r.proposed_change ? String(r.proposed_change) : undefined,
    commitSha: r.commit_sha ? String(r.commit_sha) : undefined,
    prNumber: r.pr_number !== null && r.pr_number !== undefined ? Number(r.pr_number) : undefined,
    repoSyncStatus: r.repo_sync_status as ProjectIssue['repoSyncStatus'],
    status: r.status as ProjectIssue['status'],
    priority: r.priority as ProjectIssue['priority'],
    authorName: String(r.author_name),
    authorMemberId: r.author_member_id ? String(r.author_member_id) : undefined,
    createdAt: String(r.created_at),
    updatedAt: String(r.updated_at),
    comments: JSON.parse(String(r.comments_json)),
  })) as ProjectIssue[];

  const performanceRecords = (
    db.prepare('SELECT * FROM performance_records ORDER BY sort_order ASC').all() as Array<
      Record<string, unknown>
    >
  ).map((r) => ({
    id: String(r.id),
    month: String(r.month),
    memberId: String(r.member_id),
    status: r.status as MonthlyPerformanceRecord['status'],
    self: JSON.parse(String(r.self_json)),
    manager: JSON.parse(String(r.manager_json)),
    business: JSON.parse(String(r.business_json)),
    calibrationNote: r.calibration_note ? String(r.calibration_note) : undefined,
  })) as MonthlyPerformanceRecord[];

  const memberDossiers = (
    db.prepare('SELECT * FROM member_dossiers ORDER BY sort_order ASC').all() as Array<
      Record<string, unknown>
    >
  ).map((r) => ({
    memberId: String(r.member_id),
    initialProfile: JSON.parse(String(r.initial_profile_json)),
    currentRank: String(r.current_rank),
    targetRank: String(r.target_rank),
    targetPromotionWindow: String(r.target_promotion_window),
    specialtyDirection: String(r.specialty_direction),
    capabilityGaps: JSON.parse(String(r.capability_gaps_json)),
    mentorName: String(r.mentor_name),
    mentorRole: String(r.mentor_role),
    mentoringCadence: String(r.mentoring_cadence),
    studyPlan: JSON.parse(String(r.study_plan_json)),
    practicalPlan: JSON.parse(String(r.practical_plan_json)),
    achievements: JSON.parse(String(r.achievements_json)),
    evaluations: JSON.parse(String(r.evaluations_json)),
    crystalRecords: JSON.parse(String(r.crystal_records_json)),
  })) as MemberDossier[];

  const notifications = (
    db.prepare('SELECT * FROM notifications ORDER BY sort_order ASC').all() as Array<
      Record<string, unknown>
    >
  ).map((r) => ({
    id: String(r.id),
    title: String(r.title),
    description: String(r.description),
    category: r.category as AppNotification['category'],
    timestamp: String(r.timestamp),
    read: Boolean(r.read),
    targetView: r.target_view as AppNotification['targetView'],
    targetEntity: r.target_entity_json ? JSON.parse(String(r.target_entity_json)) : undefined,
  })) as AppNotification[];

  return {
    projects,
    members,
    aiAgents,
    tasks,
    dailyReports,
    vacantBpSlots,
    knowledgeLayers,
    dispatchLogs,
    workGoals,
    okrNodes,
    probationPlans,
    requirements,
    issues,
    performanceRecords,
    memberDossiers,
    notifications,
  };
}

export function recordIssueSyncEvent(event: { issueId: string; action: string; fromStatus?: string; toStatus: string; externalId?: string; externalUrl?: string; actor?: string; error?: string }): void {
  const db = getDb();
  db.prepare('INSERT INTO issue_sync_events (id, issue_id, action, from_status, to_status, external_id, external_url, actor, error, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)').run(`ise-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`, event.issueId, event.action, event.fromStatus ?? null, event.toStatus, event.externalId ?? null, event.externalUrl ?? null, event.actor ?? null, event.error ?? null, new Date().toISOString());
}

export function commitWorkspaceCollections(
  collections: Partial<WorkspaceCollections>,
): void {
  const db = getDb();
  db.exec('BEGIN IMMEDIATE');
  try {
    if (Array.isArray(collections.projects)) {
      writeProjects(db, collections.projects);
    }
    if (Array.isArray(collections.members)) {
      writeMembers(db, collections.members);
    }
    if (Array.isArray(collections.aiAgents)) {
      writeAiAgents(db, collections.aiAgents);
    }
    if (Array.isArray(collections.tasks)) {
      writeTasks(db, collections.tasks);
    }
    if (Array.isArray(collections.dailyReports)) {
      writeDailyReports(db, collections.dailyReports);
    }
    if (Array.isArray(collections.vacantBpSlots)) {
      writeVacantBpSlots(db, collections.vacantBpSlots);
    }
    if (Array.isArray(collections.knowledgeLayers)) {
      writeKnowledgeLayers(db, collections.knowledgeLayers);
    }
    if (Array.isArray(collections.dispatchLogs)) {
      writeDispatchLogs(db, collections.dispatchLogs);
    }
    if (Array.isArray(collections.workGoals)) {
      writeWorkGoals(db, collections.workGoals);
    }
    if (Array.isArray(collections.okrNodes)) {
      writeOkrNodes(db, collections.okrNodes);
    }
    if (Array.isArray(collections.probationPlans)) {
      writeProbationPlans(db, collections.probationPlans);
    }
    if (Array.isArray(collections.requirements)) {
      writeRequirements(db, collections.requirements);
    }
    if (Array.isArray(collections.issues)) {
      writeIssues(db, collections.issues);
    }
    if (Array.isArray(collections.performanceRecords)) {
      writePerformanceRecords(db, collections.performanceRecords);
    }
    if (Array.isArray(collections.memberDossiers)) {
      writeMemberDossiers(db, collections.memberDossiers);
    }
    if (Array.isArray(collections.notifications)) {
      writeNotifications(db, collections.notifications);
    }
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
}
