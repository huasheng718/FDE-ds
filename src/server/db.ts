import { initSchema } from './database/schema';
import { writeProjects, writeMembers, writeAiAgents, writeTasks, writeDailyReports, writeVacantBpSlots, writeKnowledgeLayers, writeDispatchLogs } from './database/writeOperations';
import { writeWorkGoals, writeOkrNodes, writeProbationPlans, writeRequirements, writePerformanceRecords, writeMemberDossiers, writeNotifications } from './database/writePlanning';
import { listMeetings, writeMeetings } from './database/writeMeetings';
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';

import { listIssues, writeIssues } from './repositories/issuesRepository';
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

import type { WorkspaceCollections } from './database/workspaceTypes';
export { WORKSPACE_COLLECTION_KEYS } from './database/workspaceTypes';
export type { WorkspaceCollections, WorkspaceCollectionKey } from './database/workspaceTypes';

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

export function getDb(): DatabaseSync {
  if (globalForSqlite.__fdeSqliteDb) {
    return globalForSqlite.__fdeSqliteDb;
  }

  const dbPath = resolveDbPath();
  fs.mkdirSync(path.dirname(dbPath), { recursive: true });

  const db = new DatabaseSync(dbPath);
  initSchema(db);
  const meetingColumns = db.prepare('PRAGMA table_info(meetings)').all() as Array<{ name: string }>;
  if (!meetingColumns.some((column) => column.name === 'source')) db.exec("ALTER TABLE meetings ADD COLUMN source TEXT NOT NULL DEFAULT 'manual'");
  if (!meetingColumns.some((column) => column.name === 'source_url')) db.exec('ALTER TABLE meetings ADD COLUMN source_url TEXT');
  if (!meetingColumns.some((column) => column.name === 'source_file_name')) db.exec('ALTER TABLE meetings ADD COLUMN source_file_name TEXT');
  const issueColumns = db.prepare('PRAGMA table_info(issues)').all() as Array<{ name: string }>;
  if (!issueColumns.some((column) => column.name === 'commit_sha')) db.exec('ALTER TABLE issues ADD COLUMN commit_sha TEXT');
  if (!issueColumns.some((column) => column.name === 'pr_number')) db.exec('ALTER TABLE issues ADD COLUMN pr_number INTEGER');
  const userColumns = db.prepare('PRAGMA table_info(users)').all() as Array<{ name: string }>;
  if (!userColumns.some((column) => column.name === 'status')) db.exec("ALTER TABLE users ADD COLUMN status TEXT NOT NULL DEFAULT 'active'");
  const memberColumns = db.prepare('PRAGMA table_info(members)').all() as Array<{ name: string }>;
  if (!memberColumns.some((column) => column.name === 'gitlab_username')) db.exec('ALTER TABLE members ADD COLUMN gitlab_username TEXT');
  const projectColumns = db.prepare('PRAGMA table_info(projects)').all() as Array<{ name: string }>;
  if (!projectColumns.some((column) => column.name === 'lifecycle_status')) db.exec("ALTER TABLE projects ADD COLUMN lifecycle_status TEXT NOT NULL DEFAULT 'active'");

  db.prepare(
    "UPDATE issues SET repo_url = 'https://github.com/huasheng718/FDE-ds.git' WHERE repo_url = 'git@code.fde-workbench.internal:fde/fde-ops-cockpit.git'",
  ).run();
  db.exec(`CREATE TABLE IF NOT EXISTS dingtalk_sync_state (id INTEGER PRIMARY KEY CHECK (id = 1), last_run_at TEXT, last_status TEXT, last_error TEXT, last_message TEXT, report_count INTEGER NOT NULL DEFAULT 0, member_count INTEGER NOT NULL DEFAULT 0, new_member_count INTEGER NOT NULL DEFAULT 0, imported_count INTEGER NOT NULL DEFAULT 0, skipped_count INTEGER NOT NULL DEFAULT 0, window_start TEXT, window_end TEXT)`);

  globalForSqlite.__fdeSqliteDb = db;
  return db;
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
    lifecycleStatus: (r.lifecycle_status as FdeProject['lifecycleStatus']) ?? 'active',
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
    gitlabUsername: r.gitlab_username ? String(r.gitlab_username) : undefined,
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

  const issues = listIssues(db);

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

  const meetings = listMeetings(db);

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
    meetings,
  };
}
export { recordIssueSyncEvent } from './audit';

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
    if (Array.isArray(collections.meetings)) {
      writeMeetings(db, collections.meetings);
    }
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
}
