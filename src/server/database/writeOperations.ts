import type { DatabaseSync } from 'node:sqlite';
import type { AiAgentWorker, AppNotification, DailyReportEntry, DispatchRecord, FdeMember, FdeProject, FdeTask, KnowledgeTowerLayer, MemberDossier, MemberProbationPlan, MonthlyPerformanceRecord, OkrCanvasNode, RawRequirement, VacantBpSlot, WorkGoal } from '../../types/fde';

export function writeProjects(db: DatabaseSync, items: FdeProject[]): void {
  db.prepare('DELETE FROM projects').run();
  const stmt = db.prepare(`
    INSERT INTO projects (
      id, code, name, client, team_group, zone_name, mineral_type, stage,
      progress, target_progress, monthly_goal_pct, monthly_goal_target,
      knowledge_docs_count, status, lifecycle_status, sla_days_left, blocker_summary,
      milestones_json, grid_pos_json, velocity_history_json, sort_order
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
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
      p.lifecycleStatus ?? 'active',
      p.slaDaysLeft,
      p.blockerSummary ?? null,
      JSON.stringify(p.milestones ?? []),
      JSON.stringify(p.gridPos),
      JSON.stringify(p.velocityHistory ?? []),
      idx,
    );
  });
}

export function writeMembers(db: DatabaseSync, items: FdeMember[]): void {
  db.prepare('DELETE FROM members').run();
  const stmt = db.prepare(`
    INSERT INTO members (
      id, name, initials, team_group, role, specialty, mode, employment_status,
      joined_date, resigned_date, mole_title, mole_variant, home_zone,
      knowledge_contributed, capacity_hours, grid_pos_json, zone_box_json,
      resource_mine_pos_json, resource_mine_name, primary_knowledge_layer_id,
      throughput_history_json, gitlab_username, sort_order
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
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
      m.gitlabUsername ?? null,
      idx,
    );
  });
}

export function writeAiAgents(db: DatabaseSync, items: AiAgentWorker[]): void {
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

export function writeTasks(db: DatabaseSync, items: FdeTask[]): void {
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

export function writeDailyReports(db: DatabaseSync, items: DailyReportEntry[]): void {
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

export function writeVacantBpSlots(db: DatabaseSync, items: VacantBpSlot[]): void {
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

export function writeKnowledgeLayers(db: DatabaseSync, items: KnowledgeTowerLayer[]): void {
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

export function writeDispatchLogs(db: DatabaseSync, items: DispatchRecord[]): void {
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
