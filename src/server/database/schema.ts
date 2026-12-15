import type { DatabaseSync } from 'node:sqlite';

export function initSchema(db: DatabaseSync): void {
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
      status TEXT NOT NULL DEFAULT 'active',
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

    CREATE TABLE IF NOT EXISTS account_invites (
      id TEXT PRIMARY KEY,
      email TEXT NOT NULL UNIQUE,
      name TEXT,
      member_id TEXT,
      role TEXT NOT NULL DEFAULT 'member',
      role_label TEXT,
      department TEXT NOT NULL DEFAULT 'AI 项目组',
      workspace_name TEXT NOT NULL DEFAULT 'FDE 核心交付工作区',
      created_at TEXT NOT NULL,
      claimed_by_user_id TEXT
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

