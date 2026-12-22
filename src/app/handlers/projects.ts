import type {
  DailyReportEntry,
  FdeProject,
  FdeTask,
  MeetingRecord,
  MemberDossier,
  ProjectLifecycleStatus,
  RawRequirement,
  WorkGoal,
} from '@/types/fde';

export const PROJECT_TEAM_GROUPS: Array<FdeProject['teamGroup']> = ['业务 BP 组', 'AI 项目组'];
export const PROJECT_STAGES: Array<FdeProject['stage']> = ['方案验证', '架构实施', '集成联调', '上线验收'];
export const PROJECT_HEALTH_STATUSES: Array<FdeProject['status']> = ['nominal', 'warning', 'critical'];

export interface ProjectDraft {
  code: string;
  name: string;
  client: string;
  teamGroup: FdeProject['teamGroup'];
  zoneName: string;
  mineralType: string;
  stage: FdeProject['stage'];
  progress: number;
  targetProgress: number;
  monthlyGoalPct: number;
  monthlyGoalTarget: number;
  knowledgeDocsCount: number;
  status: FdeProject['status'];
  slaDaysLeft: number;
  blockerSummary: string;
}

export const DEFAULT_PROJECT_DRAFT: ProjectDraft = {
  code: '',
  name: '',
  client: '',
  teamGroup: '业务 BP 组',
  zoneName: '',
  mineralType: '',
  stage: '方案验证',
  progress: 0,
  targetProgress: 100,
  monthlyGoalPct: 0,
  monthlyGoalTarget: 100,
  knowledgeDocsCount: 0,
  status: 'nominal',
  slaDaysLeft: 30,
  blockerSummary: '',
};

export interface ProjectReferenceSources {
  tasks: FdeTask[];
  requirements: RawRequirement[];
  workGoals: WorkGoal[];
  dailyReports: DailyReportEntry[];
  meetings: MeetingRecord[];
  memberDossiers: MemberDossier[];
}

export interface ProjectReferenceCounts {
  tasks: number;
  requirements: number;
  workGoals: number;
  dailyReports: number;
  meetings: number;
  dossierRecords: number;
  total: number;
}

export function getProjectLifecycle(project: FdeProject): ProjectLifecycleStatus {
  return project.lifecycleStatus ?? 'active';
}

export function countProjectReferences(
  projectId: string,
  sources: ProjectReferenceSources,
): ProjectReferenceCounts {
  const tasks = sources.tasks.filter((item) => item.projectId === projectId).length;
  const requirements = sources.requirements.filter((item) => item.projectId === projectId).length;
  const workGoals = sources.workGoals.filter((item) => item.projectId === projectId).length;
  const dailyReports = sources.dailyReports.filter((item) => item.projectId === projectId).length;
  const meetings = sources.meetings.filter((item) => item.projectId === projectId).length;
  const dossierRecords = sources.memberDossiers.reduce(
    (sum, dossier) =>
      sum +
      (dossier.practicalPlan ?? []).filter((item) => item.projectId === projectId).length +
      (dossier.achievements ?? []).filter((item) => item.projectId === projectId).length +
      (dossier.crystalRecords ?? []).filter((item) => item.projectId === projectId).length,
    0,
  );
  return {
    tasks,
    requirements,
    workGoals,
    dailyReports,
    meetings,
    dossierRecords,
    total: tasks + requirements + workGoals + dailyReports + meetings + dossierRecords,
  };
}

export function describeProjectReferences(counts: ProjectReferenceCounts): string {
  const parts = [
    counts.tasks > 0 ? `任务 ${counts.tasks}` : '',
    counts.requirements > 0 ? `需求 ${counts.requirements}` : '',
    counts.workGoals > 0 ? `目标 ${counts.workGoals}` : '',
    counts.dailyReports > 0 ? `日报 ${counts.dailyReports}` : '',
    counts.meetings > 0 ? `纪要 ${counts.meetings}` : '',
    counts.dossierRecords > 0 ? `成员档案 ${counts.dossierRecords}` : '',
  ].filter(Boolean);
  return parts.length > 0 ? parts.join('、') : '无关联数据';
}

export function isProjectEmpty(counts: ProjectReferenceCounts): boolean {
  return counts.total === 0;
}

export function isProjectCompleted(project: FdeProject): boolean {
  return project.progress >= 100;
}

export function canEditProject(project: FdeProject): boolean {
  return getProjectLifecycle(project) === 'active';
}

export function canDeleteProject(counts: ProjectReferenceCounts): boolean {
  return isProjectEmpty(counts);
}

export function canDisableProject(project: FdeProject, counts: ProjectReferenceCounts): boolean {
  return getProjectLifecycle(project) === 'active' && !isProjectEmpty(counts);
}

export function canArchiveProject(project: FdeProject): boolean {
  return getProjectLifecycle(project) === 'active' && isProjectCompleted(project);
}

export function canEnableProject(project: FdeProject): boolean {
  return getProjectLifecycle(project) === 'disabled';
}

export function projectToDraft(project: FdeProject): ProjectDraft {
  return {
    code: project.code,
    name: project.name,
    client: project.client,
    teamGroup: project.teamGroup,
    zoneName: project.zoneName,
    mineralType: project.mineralType,
    stage: project.stage,
    progress: project.progress,
    targetProgress: project.targetProgress,
    monthlyGoalPct: project.monthlyGoalPct,
    monthlyGoalTarget: project.monthlyGoalTarget,
    knowledgeDocsCount: project.knowledgeDocsCount,
    status: project.status,
    slaDaysLeft: project.slaDaysLeft,
    blockerSummary: project.blockerSummary ?? '',
  };
}

function isPercent(value: number): boolean {
  return Number.isFinite(value) && value >= 0 && value <= 100;
}

export function validateProjectDraft(
  draft: ProjectDraft,
  existingProjects: FdeProject[],
  editingId?: string,
): string | null {
  const code = draft.code.trim();
  if (!draft.name.trim()) return '请输入项目名称';
  if (!code) return '请输入项目编号';
  if (
    existingProjects.some(
      (project) =>
        project.id !== editingId &&
        project.code.trim().toLowerCase() === code.toLowerCase(),
    )
  ) {
    return '项目编号已存在';
  }
  if (
    ![draft.progress, draft.targetProgress, draft.monthlyGoalPct, draft.monthlyGoalTarget].every(
      isPercent,
    )
  ) {
    return '进度与目标比例需在 0–100 之间';
  }
  if (!Number.isInteger(draft.knowledgeDocsCount) || draft.knowledgeDocsCount < 0) {
    return '知识沉淀篇数需为非负整数';
  }
  if (!Number.isInteger(draft.slaDaysLeft) || draft.slaDaysLeft < 0) {
    return 'SLA 剩余天数需为非负整数';
  }
  return null;
}

function normalizePercent(value: number): number {
  return Math.round(Math.max(0, Math.min(100, Number.isFinite(value) ? value : 0)));
}

function normalizeCount(value: number): number {
  return Math.max(0, Math.floor(Number.isFinite(value) ? value : 0));
}

export function buildNewProject(draft: ProjectDraft, existingProjects: FdeProject[]): FdeProject {
  const baseId = `proj-${Date.now()}`;
  let id = baseId;
  let suffix = 1;
  while (existingProjects.some((project) => project.id === id)) {
    id = `${baseId}-${suffix}`;
    suffix += 1;
  }
  return {
    id,
    code: draft.code.trim(),
    name: draft.name.trim(),
    client: draft.client.trim(),
    teamGroup: draft.teamGroup,
    zoneName: draft.zoneName.trim(),
    mineralType: draft.mineralType.trim(),
    stage: draft.stage,
    progress: normalizePercent(draft.progress),
    targetProgress: normalizePercent(draft.targetProgress),
    monthlyGoalPct: normalizePercent(draft.monthlyGoalPct),
    monthlyGoalTarget: normalizePercent(draft.monthlyGoalTarget),
    knowledgeDocsCount: normalizeCount(draft.knowledgeDocsCount),
    status: draft.status,
    lifecycleStatus: 'active',
    slaDaysLeft: normalizeCount(draft.slaDaysLeft),
    blockerSummary: draft.blockerSummary.trim() || undefined,
    milestones: [],
    gridPos: { x: 0, y: 0 },
    velocityHistory: [],
  };
}

export function applyProjectDraft(project: FdeProject, draft: ProjectDraft): FdeProject {
  return {
    ...project,
    code: draft.code.trim(),
    name: draft.name.trim(),
    client: draft.client.trim(),
    teamGroup: draft.teamGroup,
    zoneName: draft.zoneName.trim(),
    mineralType: draft.mineralType.trim(),
    stage: draft.stage,
    progress: normalizePercent(draft.progress),
    targetProgress: normalizePercent(draft.targetProgress),
    monthlyGoalPct: normalizePercent(draft.monthlyGoalPct),
    monthlyGoalTarget: normalizePercent(draft.monthlyGoalTarget),
    knowledgeDocsCount: normalizeCount(draft.knowledgeDocsCount),
    status: draft.status,
    slaDaysLeft: normalizeCount(draft.slaDaysLeft),
    blockerSummary: draft.blockerSummary.trim() || undefined,
  };
}
