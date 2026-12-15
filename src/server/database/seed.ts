import { writeProjects, writeMembers, writeAiAgents, writeTasks, writeDailyReports, writeVacantBpSlots, writeKnowledgeLayers, writeDispatchLogs } from './writeOperations';
import { writeWorkGoals, writeOkrNodes, writeProbationPlans, writeRequirements, writePerformanceRecords, writeMemberDossiers, writeNotifications } from './writePlanning';
import crypto from 'node:crypto';
import type { DatabaseSync } from 'node:sqlite';
import { DEFAULT_USER_SETTINGS } from '../../config/workspaceConfig';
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
} from '../../data/initialFdeState';
import { writeIssues } from '../repositories/issuesRepository';
import type { AuthUser, UserSettings } from '../../types/fde';
import { isValidChinaMobile, normalizeChinaMobile } from '../../utils/phone';

function generateMcpToken(): string {
  return `fde_pat_${crypto.randomBytes(16).toString('hex')}`;
}

export function seedWorkspaceCollections(db: DatabaseSync): void {
  db.exec('DELETE FROM meetings');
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

export function seedUsersIfNeeded(db: DatabaseSync): void {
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
    const normalizedPhone = acc.phone ? normalizeChinaMobile(acc.phone) : null;
    insertUser.run(
      acc.id,
      acc.name,
      acc.email ? acc.email.toLowerCase() : null,
      acc.role,
      acc.roleLabel,
      acc.memberId ?? null,
      acc.department,
      acc.workspaceName,
      acc.wecomBound ? 1 : 0,
      normalizedPhone && isValidChinaMobile(normalizedPhone) ? normalizedPhone : null,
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
