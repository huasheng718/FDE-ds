import React, { useEffect, useMemo, useState } from 'react';
import { ListPlus, Plus, Trash2, X } from 'lucide-react';
import {
  FdeMember,
  FdeProject,
  RawRequirement,
  TaskPriority,
  TaskType,
  WorkGoal,
} from '../types/fde';
import { NewTaskPayload, TASK_TYPES } from '../utils/taskHelpers';

interface DraftTaskRow {
  key: string;
  taskType: TaskType;
  title: string;
  assigneeId: string;
  hours: number;
  priority: TaskPriority;
  projectId: string;
  goalId: string;
  dueDate: string;
}

interface ConvertRequirementToTasksModalProps {
  isOpen: boolean;
  onClose: () => void;
  requirements: RawRequirement[];
  initialRequirementId?: string | null;
  members: FdeMember[];
  projects: FdeProject[];
  goals: WorkGoal[];
  onConvert: (
    reqId: string,
    tasks: NewTaskPayload[],
    markRequirementPlanned: boolean,
  ) => void;
}

export function ConvertRequirementToTasksModal({
  isOpen,
  onClose,
  requirements,
  initialRequirementId,
  members,
  projects,
  goals,
  onConvert,
}: ConvertRequirementToTasksModalProps) {
  const activeMembers = useMemo(
    () => members.filter((m) => m.employmentStatus !== 'resigned'),
    [members],
  );

  const [selectedReqId, setSelectedReqId] = useState<string>(
    initialRequirementId ?? requirements[0]?.id ?? '',
  );
  const [rows, setRows] = useState<DraftTaskRow[]>([]);
  const [markPlanned, setMarkPlanned] = useState(true);

  const buildDefaultRows = (req: RawRequirement | undefined): DraftTaskRow[] => {
    if (!req) return [];
    const fallbackMember =
      activeMembers.find((m) => m.id === req.ownerMemberId)?.id ??
      activeMembers[0]?.id ??
      req.ownerMemberId;
    const defaultGoalId =
      req.plannedGoalIds[0] ??
      goals.find((g) => g.projectId === req.projectId && g.status !== 'completed')?.id ??
      '';
    const baseDue = req.expectedDueDate || '12-18';
    const ts = Date.now();
    return [
      {
        key: `row-${ts}-1`,
        taskType: '调研',
        title: `[${req.code}] ${req.requesterDept}场景调研与口径对齐`,
        assigneeId: fallbackMember,
        hours: 4,
        priority: req.priority,
        projectId: req.projectId ?? '',
        goalId: defaultGoalId,
        dueDate: baseDue,
      },
      {
        key: `row-${ts}-2`,
        taskType: 'coding',
        title: `[${req.code}] ${req.title}核心实现与联调`,
        assigneeId: fallbackMember,
        hours: 8,
        priority: req.priority,
        projectId: req.projectId ?? '',
        goalId: defaultGoalId,
        dueDate: baseDue,
      },
    ];
  };

  useEffect(() => {
    if (!isOpen) return;
    const targetId = initialRequirementId ?? requirements[0]?.id ?? '';
    setSelectedReqId(targetId);
    const req = requirements.find((r) => r.id === targetId);
    setRows(buildDefaultRows(req));
    setMarkPlanned(req ? req.status !== 'planned' : true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, initialRequirementId]);

  if (!isOpen) return null;

  const activeReq = requirements.find((r) => r.id === selectedReqId);

  const handleSelectRequirementChange = (nextReqId: string) => {
    setSelectedReqId(nextReqId);
    const req = requirements.find((r) => r.id === nextReqId);
    setRows(buildDefaultRows(req));
    setMarkPlanned(req ? req.status !== 'planned' : true);
  };

  const handleAddRow = (presetType: TaskType = '产品') => {
    const fallbackMember =
      activeMembers.find((m) => m.id === activeReq?.ownerMemberId)?.id ??
      activeMembers[0]?.id ??
      '';
    const defaultGoalId =
      activeReq?.plannedGoalIds[0] ??
      goals.find((g) => g.projectId === activeReq?.projectId && g.status !== 'completed')
        ?.id ??
      '';
    const suffixMap: Record<TaskType, string> = {
      调研: '需求边界与场景调研',
      产品: '方案与规则设计',
      coding: '功能开发与联调',
      汇报: '阶段成果与验收汇报',
      开会: '跨部门对齐评审会',
      学习: '相关技术资料研读',
    };
    setRows((prev) => [
      ...prev,
      {
        key: `row-${Date.now()}-${prev.length + 1}`,
        taskType: presetType,
        title: activeReq
          ? `[${activeReq.code}] ${suffixMap[presetType]}`
          : suffixMap[presetType],
        assigneeId: fallbackMember,
        hours: presetType === '开会' || presetType === '汇报' ? 2 : 4,
        priority: activeReq?.priority ?? '中',
        projectId: activeReq?.projectId ?? '',
        goalId: defaultGoalId,
        dueDate: activeReq?.expectedDueDate || '12-18',
      },
    ]);
  };

  const updateRow = (key: string, patch: Partial<DraftTaskRow>) => {
    setRows((prev) => prev.map((r) => (r.key === key ? { ...r, ...patch } : r)));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeReq) return;
    const validRows = rows.filter((r) => r.title.trim() && r.assigneeId);
    if (validRows.length === 0) return;

    const payloads: NewTaskPayload[] = validRows.map((r) => ({
      title: r.title.trim(),
      taskType: r.taskType,
      status: 'todo',
      projectId: r.projectId,
      goalId: r.goalId || undefined,
      sourceRequirementId: activeReq.id,
      sourceRequirementCode: activeReq.code,
      assigneeId: r.assigneeId,
      hours: Math.max(1, Math.min(80, Number(r.hours) || 4)),
      priority: r.priority,
      progress: 0,
      dueDate: r.dueDate.trim() || undefined,
      description: `由原始需求 ${activeReq.code}（${activeReq.requesterDept} · ${activeReq.requesterName}）拆解转化。`,
    }));

    onConvert(activeReq.id, payloads, markPlanned);
    onClose();
  };

  const totalHours = rows.reduce((s, r) => s + (Number(r.hours) || 0), 0);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="convert-req-tasks-title"
    >
      <div
        data-testid="convert-req-tasks-modal"
        className="w-full max-w-4xl bg-background-primary-default border border-border-button-default rounded-xl shadow-xl overflow-hidden max-h-[92vh] flex flex-col"
      >
        <div className="px-5 py-4 border-b border-border-button-default flex items-center justify-between gap-3 shrink-0">
          <div>
            <h3
              id="convert-req-tasks-title"
              className="text-base font-semibold text-text-primary flex items-center gap-2"
            >
              <ListPlus className="w-4 h-4 text-accent-600" />
              <span>从原始需求拆解为执行任务 (1:N)</span>
            </h3>
            <p className="text-xs text-text-tertiary mt-0.5">
              将 1 条原始需求拆分为多条不同类型（调研、产品、coding、汇报、开会、学习）的可执行任务，并绑定项目与目标
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭转化弹窗"
            className="p-1.5 text-text-tertiary hover:text-text-secondary rounded cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form
          onSubmit={handleSubmit}
          className="p-5 space-y-4 overflow-y-auto flex-1 text-xs"
        >
          {/* Requirement Selector & Context */}
          <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-start">
            <div className="md:col-span-5">
              <label className="block font-semibold text-text-secondary mb-1">
                来源原始需求
              </label>
              <select
                value={selectedReqId}
                onChange={(e) => handleSelectRequirementChange(e.target.value)}
                disabled={Boolean(initialRequirementId)}
                className="w-full px-3 py-2 bg-background-primary-default border border-border-button-hover rounded-lg focus:outline-none focus:border-accent-600 disabled:bg-background-secondary-default"
              >
                {requirements.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.code} · {r.title}
                  </option>
                ))}
              </select>
            </div>

            {activeReq && (
              <div className="md:col-span-7 p-3 bg-background-secondary-default border border-border-button-default rounded-lg space-y-1">
                <div className="flex items-center justify-between gap-2 text-[11px] text-text-tertiary font-mono-tabular">
                  <span>
                    {activeReq.requesterDept} · {activeReq.requesterName} ·{' '}
                    {activeReq.sourceChannel}
                  </span>
                  <span>期望交付 {activeReq.expectedDueDate || '待定'}</span>
                </div>
                <div className="text-text-secondary leading-relaxed line-clamp-2">
                  {activeReq.rawDescription}
                </div>
              </div>
            )}
          </div>

          {/* Quick-add preset bar */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-text-tertiary font-medium mr-1">快捷追加任务类型：</span>
              {TASK_TYPES.map((tType) => (
                <button
                  key={tType}
                  type="button"
                  onClick={() => handleAddRow(tType)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium text-text-secondary bg-background-tertiary-default hover:bg-accent-50 hover:text-accent-700 border border-border-button-default rounded-md cursor-pointer transition-colors"
                >
                  <Plus className="w-3 h-3" />
                  <span>{tType}</span>
                </button>
              ))}
            </div>
            <div className="font-mono-tabular text-text-secondary">
              共 <span className="font-semibold text-text-primary">{rows.length}</span> 项任务 ·
              预计 <span className="font-semibold text-accent-700">{totalHours}h</span>
            </div>
          </div>

          {/* Batch Task Rows */}
          <div className="space-y-2.5">
            {rows.map((row, idx) => (
              <div
                key={row.key}
                data-convert-task-row={idx}
                className="p-3.5 border border-border-button-default rounded-xl bg-background-primary-default space-y-2.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono-tabular font-semibold text-text-tertiary">
                    子任务 #{idx + 1}
                  </span>
                  {rows.length > 1 && (
                    <button
                      type="button"
                      onClick={() =>
                        setRows((prev) => prev.filter((r) => r.key !== row.key))
                      }
                      aria-label={`删除子任务 ${idx + 1}`}
                      className="p-1 text-text-tertiary hover:text-text-error-primary rounded cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5">
                  <div className="md:col-span-2">
                    <label className="block text-[11px] text-text-tertiary mb-1">
                      任务类型
                    </label>
                    <select
                      value={row.taskType}
                      onChange={(e) =>
                        updateRow(row.key, { taskType: e.target.value as TaskType })
                      }
                      className="w-full px-2.5 py-1.5 bg-background-primary-default border border-border-button-hover rounded-lg focus:outline-none focus:border-accent-600"
                    >
                      {TASK_TYPES.map((t) => (
                        <option key={t} value={t}>
                          {t}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="md:col-span-6">
                    <label className="block text-[11px] text-text-tertiary mb-1">
                      任务标题 <span className="text-text-error-primary">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      value={row.title}
                      onChange={(e) => updateRow(row.key, { title: e.target.value })}
                      placeholder="输入具体可执行任务..."
                      className="w-full px-2.5 py-1.5 bg-background-primary-default border border-border-button-hover rounded-lg focus:outline-none focus:border-accent-600"
                    />
                  </div>

                  <div className="md:col-span-2">
                    <label className="block text-[11px] text-text-tertiary mb-1">
                      负责人
                    </label>
                    <select
                      value={row.assigneeId}
                      onChange={(e) =>
                        updateRow(row.key, { assigneeId: e.target.value })
                      }
                      className="w-full px-2 py-1.5 bg-background-primary-default border border-border-button-hover rounded-lg focus:outline-none focus:border-accent-600"
                    >
                      {activeMembers.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="md:col-span-2 grid grid-cols-2 gap-1.5">
                    <div>
                      <label className="block text-[11px] text-text-tertiary mb-1">
                        工时(h)
                      </label>
                      <input
                        type="number"
                        min={1}
                        max={80}
                        value={row.hours}
                        onChange={(e) =>
                          updateRow(row.key, { hours: Number(e.target.value) })
                        }
                        className="w-full px-2 py-1.5 bg-background-primary-default border border-border-button-hover rounded-lg font-mono-tabular focus:outline-none focus:border-accent-600"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-text-tertiary mb-1">
                        优先级
                      </label>
                      <select
                        value={row.priority}
                        onChange={(e) =>
                          updateRow(row.key, {
                            priority: e.target.value as TaskPriority,
                          })
                        }
                        className="w-full px-1.5 py-1.5 bg-background-primary-default border border-border-button-hover rounded-lg focus:outline-none focus:border-accent-600"
                      >
                        <option value="高">高</option>
                        <option value="中">中</option>
                        <option value="常规">常规</option>
                      </select>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5">
                  <div className="md:col-span-4">
                    <label className="block text-[11px] text-text-tertiary mb-1">
                      关联项目（可选）
                    </label>
                    <select
                      value={row.projectId}
                      onChange={(e) =>
                        updateRow(row.key, { projectId: e.target.value })
                      }
                      className="w-full px-2.5 py-1.5 bg-background-secondary-default border border-border-button-default rounded-lg focus:outline-none focus:bg-background-primary-default focus:border-accent-600"
                    >
                      <option value="">暂不关联项目</option>
                      {projects.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.code} · {p.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="md:col-span-6">
                    <label className="block text-[11px] text-text-tertiary mb-1">
                      关联目标（可选）
                    </label>
                    <select
                      value={row.goalId}
                      onChange={(e) => updateRow(row.key, { goalId: e.target.value })}
                      className="w-full px-2.5 py-1.5 bg-background-secondary-default border border-border-button-default rounded-lg focus:outline-none focus:bg-background-primary-default focus:border-accent-600"
                    >
                      <option value="">暂不关联目标</option>
                      {goals.map((g) => (
                        <option key={g.id} value={g.id}>
                          [{g.periodLabel}] {g.title}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="md:col-span-2">
                    <label className="block text-[11px] text-text-tertiary mb-1">
                      截止日期
                    </label>
                    <input
                      type="text"
                      value={row.dueDate}
                      onChange={(e) =>
                        updateRow(row.key, { dueDate: e.target.value })
                      }
                      placeholder="12-18"
                      className="w-full px-2.5 py-1.5 bg-background-secondary-default border border-border-button-default rounded-lg font-mono-tabular focus:outline-none focus:bg-background-primary-default focus:border-accent-600"
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>

          <label className="flex items-center gap-2 text-text-secondary cursor-pointer pt-1">
            <input
              type="checkbox"
              checked={markPlanned}
              onChange={(e) => setMarkPlanned(e.target.checked)}
              className="rounded border-border-button-hover text-accent-600"
            />
            <span>转化后自动将原始需求状态更新为「已规划」</span>
          </label>

          <div className="pt-3 border-t border-border-button-default flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-medium text-text-secondary bg-background-primary-default border border-border-button-hover hover:bg-background-secondary-default rounded-lg cursor-pointer"
            >
              取消
            </button>
            <button
              type="submit"
              data-testid="confirm-convert-req-tasks-btn"
              disabled={!activeReq || rows.every((r) => !r.title.trim())}
              className="px-4 py-2 text-xs font-medium text-text-white bg-accent-600 hover:bg-accent-700 disabled:bg-background-tertiary-hover rounded-lg cursor-pointer"
            >
              批量生成 {rows.filter((r) => r.title.trim()).length} 条任务
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
