import type { DatabaseSync } from 'node:sqlite';
import type { AiAgentWorker, AppNotification, DailyReportEntry, DispatchRecord, FdeMember, FdeProject, FdeTask, KnowledgeTowerLayer, MemberDossier, MemberProbationPlan, MonthlyPerformanceRecord, OkrCanvasNode, RawRequirement, VacantBpSlot, WorkGoal } from '../../types/fde';

export function writeWorkGoals(db: DatabaseSync, items: WorkGoal[]): void {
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

export function writeOkrNodes(db: DatabaseSync, items: OkrCanvasNode[]): void {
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

export function writeProbationPlans(db: DatabaseSync, items: MemberProbationPlan[]): void {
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

export function writeRequirements(db: DatabaseSync, items: RawRequirement[]): void {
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

// Issue persistence lives in ./repositories/issuesRepository.ts

export function writePerformanceRecords(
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

export function writeMemberDossiers(db: DatabaseSync, items: MemberDossier[]): void {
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

export function writeNotifications(db: DatabaseSync, items: AppNotification[]): void {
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

