import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type {
  DailyReportEntry,
  FdeProject,
  FdeTask,
  MeetingRecord,
  MemberDossier,
  RawRequirement,
  WorkGoal,
} from '@/types/fde';
import { commitWorkspaceCollections, getWorkspaceSnapshot } from '@/server/db';
import {
  applyProjectDraft,
  buildNewProject,
  canArchiveProject,
  canDeleteProject,
  canDisableProject,
  canEditProject,
  canEnableProject,
  countProjectReferences,
  DEFAULT_PROJECT_DRAFT,
  describeProjectReferences,
  isProjectEmpty,
  validateProjectDraft,
  type ProjectReferenceSources,
} from '@/app/handlers/projects';

const globalForSqlite = globalThis as typeof globalThis & { __fdeSqliteDb?: unknown };
let tmpDir: string;

beforeEach(() => {
  tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'fde-project-lifecycle-'));
  process.env.SQLITE_DB_PATH = path.join(tmpDir, 'fde.db');
  globalForSqlite.__fdeSqliteDb = undefined;
});

afterEach(() => {
  globalForSqlite.__fdeSqliteDb = undefined;
  delete process.env.SQLITE_DB_PATH;
  fs.rmSync(tmpDir, { recursive: true, force: true });
});

const baseProject: FdeProject = {
  id: 'proj-1',
  code: 'P-1',
  name: '测试项目',
  client: '测试客户',
  teamGroup: '业务 BP 组',
  zoneName: '测试矿区',
  mineralType: '测试矿种',
  stage: '方案验证',
  progress: 50,
  targetProgress: 100,
  monthlyGoalPct: 60,
  monthlyGoalTarget: 100,
  knowledgeDocsCount: 2,
  status: 'nominal',
  slaDaysLeft: 10,
  milestones: [{ id: 'ms-1', title: '里程碑', done: false, dueLabel: '12-31' }],
  gridPos: { x: 1, y: 2 },
  velocityHistory: [10, 20],
};

function project(overrides: Partial<FdeProject> = {}): FdeProject {
  return { ...baseProject, ...overrides };
}

function emptySources(): ProjectReferenceSources {
  return {
    tasks: [],
    requirements: [],
    workGoals: [],
    dailyReports: [],
    meetings: [],
    memberDossiers: [],
  };
}

const dossier = {
  memberId: 'member-1',
  practicalPlan: [{ projectId: 'proj-1' }, { projectId: 'proj-other' }],
  achievements: [{ projectId: 'proj-1' }],
  crystalRecords: [{ projectId: 'proj-1' }],
} as unknown as MemberDossier;

const sources: ProjectReferenceSources = {
  tasks: [{ projectId: 'proj-1' } as FdeTask],
  requirements: [{ projectId: 'proj-1' }, { projectId: 'proj-1' } as RawRequirement] as RawRequirement[],
  workGoals: [{ projectId: 'proj-1' } as WorkGoal],
  dailyReports: [{ projectId: 'proj-1' } as DailyReportEntry],
  meetings: [{ projectId: 'proj-1' } as MeetingRecord],
  memberDossiers: [dossier],
};

describe('project references and lifecycle rules', () => {
  it('counts every reference source for a project', () => {
    const counts = countProjectReferences('proj-1', sources);
    expect(counts).toEqual({
      tasks: 1,
      requirements: 2,
      workGoals: 1,
      dailyReports: 1,
      meetings: 1,
      dossierRecords: 3,
      total: 9,
    });
    expect(isProjectEmpty(counts)).toBe(false);
    expect(describeProjectReferences(counts)).toContain('任务 1');
    expect(describeProjectReferences(counts)).toContain('成员档案 3');
  });

  it('allows deleting only empty projects and disabling only active non-empty projects', () => {
    const empty = countProjectReferences('proj-1', emptySources());
    expect(canDeleteProject(empty)).toBe(true);
    expect(canDisableProject(project(), empty)).toBe(false);

    const nonEmpty = countProjectReferences('proj-1', sources);
    expect(canDeleteProject(nonEmpty)).toBe(false);
    expect(canDisableProject(project(), nonEmpty)).toBe(true);
    expect(canDisableProject(project({ lifecycleStatus: 'disabled' }), nonEmpty)).toBe(false);
    expect(canDisableProject(project({ lifecycleStatus: 'archived' }), nonEmpty)).toBe(false);
  });

  it('archives only active completed projects', () => {
    expect(canArchiveProject(project({ progress: 99 }))).toBe(false);
    expect(canArchiveProject(project({ progress: 100 }))).toBe(true);
    expect(canArchiveProject(project({ progress: 100, lifecycleStatus: 'disabled' }))).toBe(false);
    expect(canArchiveProject(project({ progress: 100, lifecycleStatus: 'archived' }))).toBe(false);
  });

  it('only edits active projects and only enables disabled projects', () => {
    expect(canEditProject(project())).toBe(true);
    expect(canEditProject(project({ lifecycleStatus: 'disabled' }))).toBe(false);
    expect(canEditProject(project({ lifecycleStatus: 'archived' }))).toBe(false);
    expect(canEnableProject(project({ lifecycleStatus: 'disabled' }))).toBe(true);
    expect(canEnableProject(project())).toBe(false);
    expect(canEnableProject(project({ lifecycleStatus: 'archived' }))).toBe(false);
  });
});

describe('project draft helpers', () => {
  it('validates required fields, unique code and numeric ranges', () => {
    const draft = { ...DEFAULT_PROJECT_DRAFT, code: 'bp-10', name: '新项目' };
    expect(validateProjectDraft(draft, [project()])).toBeNull();
    expect(validateProjectDraft({ ...draft, name: ' ' }, [])).toBe('请输入项目名称');
    expect(validateProjectDraft({ ...draft, code: '' }, [])).toBe('请输入项目编号');
    expect(validateProjectDraft(draft, [project({ code: 'BP-10' })])).toBe('项目编号已存在');
    expect(validateProjectDraft(draft, [project({ id: 'proj-1', code: 'BP-10' })], 'proj-1')).toBeNull();
    expect(validateProjectDraft({ ...draft, progress: 101 }, [])).toBe('进度与目标比例需在 0–100 之间');
    expect(validateProjectDraft({ ...draft, knowledgeDocsCount: -1 }, [])).toBe('知识沉淀篇数需为非负整数');
    expect(validateProjectDraft({ ...draft, slaDaysLeft: 1.5 }, [])).toBe('SLA 剩余天数需为非负整数');
  });

  it('builds a new project with defaults and a unique id', () => {
    vi.spyOn(Date, 'now').mockReturnValue(123456);
    const draft = { ...DEFAULT_PROJECT_DRAFT, code: ' NEW-1 ', name: ' 新项目 ' };
    const created = buildNewProject(draft, [project({ id: 'proj-123456' })]);
    vi.restoreAllMocks();
    expect(created.id).toBe('proj-123456-1');
    expect(created).toMatchObject({
      code: 'NEW-1',
      name: '新项目',
      stage: '方案验证',
      progress: 0,
      targetProgress: 100,
      lifecycleStatus: 'active',
      milestones: [],
      gridPos: { x: 0, y: 0 },
      velocityHistory: [],
    });
  });

  it('updates editable fields while preserving internal fields and lifecycle', () => {
    const original = project({
      lifecycleStatus: 'active',
      progress: 20,
    });
    const updated = applyProjectDraft(original, {
      ...DEFAULT_PROJECT_DRAFT,
      code: 'P-2',
      name: '改名',
      progress: 100,
      targetProgress: 80,
      blockerSummary: ' 有风险 ',
    });
    expect(updated.id).toBe('proj-1');
    expect(updated.name).toBe('改名');
    expect(updated.code).toBe('P-2');
    expect(updated.progress).toBe(100);
    expect(updated.blockerSummary).toBe('有风险');
    expect(updated.milestones).toBe(original.milestones);
    expect(updated.gridPos).toBe(original.gridPos);
    expect(updated.velocityHistory).toBe(original.velocityHistory);
    expect(updated.lifecycleStatus).toBe('active');
  });
});

describe('project lifecycle persistence', () => {
  it('persists lifecycleStatus through the workspace snapshot', () => {
    commitWorkspaceCollections({ projects: [project({ lifecycleStatus: 'archived' })] });
    expect(getWorkspaceSnapshot().projects[0].lifecycleStatus).toBe('archived');
  });

  it('defaults a missing lifecycleStatus to active', () => {
    const { lifecycleStatus: _lifecycle, ...legacy } = project();
    commitWorkspaceCollections({ projects: [legacy as FdeProject] });
    expect(getWorkspaceSnapshot().projects[0].lifecycleStatus).toBe('active');
  });
});
