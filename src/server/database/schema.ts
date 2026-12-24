import type { DatabaseSync } from 'node:sqlite';
import { isValidChinaMobile, normalizeChinaMobile } from '../../utils/phone';

const USERS_COLUMNS_SQL = `
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      email TEXT UNIQUE,
      phone TEXT,
      password_hash TEXT,
      password_salt TEXT,
      role TEXT NOT NULL,
      role_label TEXT NOT NULL,
      member_id TEXT,
      department TEXT NOT NULL,
      workspace_name TEXT NOT NULL,
      wecom_bound INTEGER NOT NULL DEFAULT 0,
      title TEXT,
      bio TEXT,
      avatar_color TEXT,
      status TEXT NOT NULL DEFAULT 'active',
      created_at TEXT NOT NULL
`;

const ACCOUNT_INVITES_COLUMNS_SQL = `
      id TEXT PRIMARY KEY,
      email TEXT,
      phone TEXT,
      name TEXT,
      member_id TEXT,
      role TEXT NOT NULL DEFAULT 'member',
      role_label TEXT,
      department TEXT NOT NULL DEFAULT 'AI 项目组',
      workspace_name TEXT NOT NULL DEFAULT 'FDE 核心交付工作区',
      created_at TEXT NOT NULL,
      claimed_by_user_id TEXT
`;

interface ColumnInfo {
  name: string;
  notnull: number;
}

function tableColumns(db: DatabaseSync, table: string): ColumnInfo[] {
  return db.prepare(`PRAGMA table_info(${table})`).all() as unknown as ColumnInfo[];
}

function tableNeedsIdentityRebuild(columns: ColumnInfo[]): boolean {
  const phone = columns.find((column) => column.name === 'phone');
  const email = columns.find((column) => column.name === 'email');
  if (!phone) return true;
  // email 已改为可选联系信息；旧库的 email NOT NULL 约束需要重建表才能放开
  if (email && email.notnull === 1) return true;
  return false;
}

function normalizeStoredPhone(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const normalized = normalizeChinaMobile(trimmed);
  return isValidChinaMobile(normalized) ? normalized : null;
}

function normalizeStoredEmail(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim().toLowerCase();
  if (!trimmed || !trimmed.includes('@')) return null;
  return trimmed;
}

/**
 * 手机号成为登录主标识、邮箱改为可选联系信息。
 * 旧库中 users.email 为 NOT NULL 且 account_invites 没有 phone 列，
 * 这里按列重建表并保留所有既有数据、会话与设置。
 */
function rebuildUsersForPhoneIdentity(db: DatabaseSync): void {
  const rows = db.prepare('SELECT * FROM users').all() as Array<Record<string, unknown>>;
  const seenPhones = new Set<string>();
  const seenEmails = new Set<string>();
  const normalizedRows = rows.map((row) => {
    let phone = normalizeStoredPhone(row.phone);
    if (phone) {
      if (seenPhones.has(phone)) phone = null;
      else seenPhones.add(phone);
    }
    let email = normalizeStoredEmail(row.email);
    if (email) {
      if (seenEmails.has(email)) email = null;
      else seenEmails.add(email);
    }
    return {
      id: String(row.id),
      name: String(row.name ?? ''),
      email,
      phone,
      password_hash: (row.password_hash as string | null) ?? null,
      password_salt: (row.password_salt as string | null) ?? null,
      role: String(row.role ?? 'member'),
      role_label: String(row.role_label ?? ''),
      member_id: (row.member_id as string | null) ?? null,
      department: String(row.department ?? 'AI 项目组'),
      workspace_name: String(row.workspace_name ?? 'FDE 核心交付工作区'),
      wecom_bound: row.wecom_bound ? 1 : 0,
      title: (row.title as string | null) ?? null,
      bio: (row.bio as string | null) ?? null,
      avatar_color: (row.avatar_color as string | null) ?? null,
      status: String(row.status ?? 'active'),
      created_at: String(row.created_at ?? new Date().toISOString()),
    };
  });

  db.exec('PRAGMA foreign_keys = OFF');
  try {
    db.exec('BEGIN IMMEDIATE');
    try {
      db.exec(`
        CREATE TABLE users_identity_migration (
          ${USERS_COLUMNS_SQL}
        )
      `);
      const insert = db.prepare(`
        INSERT INTO users_identity_migration (
          id, name, email, phone, password_hash, password_salt, role, role_label,
          member_id, department, workspace_name, wecom_bound, title, bio, avatar_color,
          status, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);
      for (const row of normalizedRows) {
        insert.run(
          row.id,
          row.name,
          row.email,
          row.phone,
          row.password_hash,
          row.password_salt,
          row.role,
          row.role_label,
          row.member_id,
          row.department,
          row.workspace_name,
          row.wecom_bound,
          row.title,
          row.bio,
          row.avatar_color,
          row.status,
          row.created_at,
        );
      }
      db.exec('DROP TABLE users');
      db.exec('ALTER TABLE users_identity_migration RENAME TO users');
      db.exec('COMMIT');
    } catch (err) {
      db.exec('ROLLBACK');
      throw err;
    }
  } finally {
    db.exec('PRAGMA foreign_keys = ON');
  }
}

function rebuildInvitesForPhoneIdentity(db: DatabaseSync): void {
  const rows = db.prepare('SELECT * FROM account_invites').all() as Array<Record<string, unknown>>;
  const seenPhones = new Set<string>();
  const seenEmails = new Set<string>();
  const normalizedRows = rows.map((row) => {
    let phone = normalizeStoredPhone(row.phone);
    if (phone) {
      if (seenPhones.has(phone)) phone = null;
      else seenPhones.add(phone);
    }
    let email = normalizeStoredEmail(row.email);
    if (email) {
      if (seenEmails.has(email)) email = null;
      else seenEmails.add(email);
    }
    return {
      id: String(row.id),
      email,
      phone,
      name: (row.name as string | null) ?? null,
      member_id: (row.member_id as string | null) ?? null,
      role: String(row.role ?? 'member'),
      role_label: (row.role_label as string | null) ?? null,
      department: String(row.department ?? 'AI 项目组'),
      workspace_name: String(row.workspace_name ?? 'FDE 核心交付工作区'),
      created_at: String(row.created_at ?? new Date().toISOString()),
      claimed_by_user_id: (row.claimed_by_user_id as string | null) ?? null,
    };
  });

  db.exec('BEGIN IMMEDIATE');
  try {
    db.exec(`
      CREATE TABLE account_invites_identity_migration (
        ${ACCOUNT_INVITES_COLUMNS_SQL}
      )
    `);
    const insert = db.prepare(`
      INSERT INTO account_invites_identity_migration (
        id, email, phone, name, member_id, role, role_label, department,
        workspace_name, created_at, claimed_by_user_id
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const row of normalizedRows) {
      insert.run(
        row.id,
        row.email,
        row.phone,
        row.name,
        row.member_id,
        row.role,
        row.role_label,
        row.department,
        row.workspace_name,
        row.created_at,
        row.claimed_by_user_id,
      );
    }
    db.exec('DROP TABLE account_invites');
    db.exec('ALTER TABLE account_invites_identity_migration RENAME TO account_invites');
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
}

function normalizePhonesBeforeUniqueIndex(db: DatabaseSync, table: 'users' | 'account_invites'): void {
  const columns = tableColumns(db, table);
  if (!columns.some((column) => column.name === 'phone')) return;

  // 已认领的邀请只是历史记录，不再参与手机号唯一性约束
  const scope = table === 'account_invites' ? ' AND claimed_by_user_id IS NULL' : '';
  const rows = db
    .prepare(`SELECT id, phone FROM ${table} WHERE phone IS NOT NULL${scope}`)
    .all() as Array<{ id: string; phone: string | null }>;
  const seen = new Set<string>();
  const update = db.prepare(`UPDATE ${table} SET phone = ? WHERE id = ?`);
  for (const row of rows) {
    const normalized = normalizeStoredPhone(row.phone);
    let next: string | null = null;
    if (normalized && !seen.has(normalized)) {
      next = normalized;
      seen.add(normalized);
    }
    if (next !== row.phone) update.run(next, row.id);
  }
}

function migrateAccountIdentitySchema(db: DatabaseSync): void {
  const userColumns = tableColumns(db, 'users');
  if (tableNeedsIdentityRebuild(userColumns)) {
    rebuildUsersForPhoneIdentity(db);
  }

  const inviteColumns = tableColumns(db, 'account_invites');
  if (tableNeedsIdentityRebuild(inviteColumns)) {
    rebuildInvitesForPhoneIdentity(db);
  }

  normalizePhonesBeforeUniqueIndex(db, 'users');
  normalizePhonesBeforeUniqueIndex(db, 'account_invites');

  db.exec(`
    CREATE UNIQUE INDEX IF NOT EXISTS users_phone_unique_idx
      ON users(phone) WHERE phone IS NOT NULL;
    DROP INDEX IF EXISTS account_invites_phone_unique_idx;
    CREATE UNIQUE INDEX IF NOT EXISTS account_invites_unclaimed_phone_unique_idx
      ON account_invites(phone) WHERE phone IS NOT NULL AND claimed_by_user_id IS NULL;
    DROP INDEX IF EXISTS account_invites_unclaimed_email_unique_idx;
    CREATE UNIQUE INDEX IF NOT EXISTS account_invites_unclaimed_email_unique_idx
      ON account_invites(email) WHERE email IS NOT NULL AND claimed_by_user_id IS NULL;
  `);
}

export function initSchema(db: DatabaseSync): void {
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;

    CREATE TABLE IF NOT EXISTS app_meta (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS users (
      ${USERS_COLUMNS_SQL}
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

    CREATE TABLE IF NOT EXISTS account_invites (
      ${ACCOUNT_INVITES_COLUMNS_SQL}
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
      lifecycle_status TEXT NOT NULL DEFAULT 'active',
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
      gitlab_username TEXT, sort_order INTEGER NOT NULL DEFAULT 0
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

    CREATE TABLE IF NOT EXISTS meetings (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      type TEXT NOT NULL,
      date TEXT NOT NULL,
      start_time TEXT,
      duration_minutes INTEGER,
      project_id TEXT,
      task_id TEXT,
      attendees_json TEXT NOT NULL,
      source TEXT NOT NULL DEFAULT 'manual',
      source_url TEXT,
      source_file_name TEXT,
      notes TEXT NOT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      sort_order INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS captcha_challenges (
      id TEXT PRIMARY KEY,
      answer_hash TEXT NOT NULL,
      expires_at INTEGER NOT NULL,
      created_at INTEGER NOT NULL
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

  migrateAccountIdentitySchema(db);
}
