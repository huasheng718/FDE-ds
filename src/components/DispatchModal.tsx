import React, { useEffect, useState } from 'react';
import { ArrowRight, X } from 'lucide-react';
import { FdeProject, FdeTask } from '../types/fde';
import { MemberMetrics } from '../utils/fdeMetrics';

interface DispatchModalProps {
  isOpen: boolean;
  onClose: () => void;
  tasks: FdeTask[];
  projects: FdeProject[];
  memberMetrics: MemberMetrics[];
  initialTaskId?: string;
  initialToMemberId?: string;
  initialReason?: string;
  onConfirmDispatch: (payload: {
    taskId: string;
    toMemberId: string;
    reason: string;
  }) => void;
}

export function DispatchModal({
  isOpen,
  onClose,
  tasks,
  projects,
  memberMetrics,
  initialTaskId,
  initialToMemberId,
  initialReason,
  onConfirmDispatch,
}: DispatchModalProps) {
  const defaultTask =
    tasks.find((t) => t.id === initialTaskId) ??
    tasks.find((t) => t.isBottleneck) ??
    tasks[0];

  const [selectedTaskId, setSelectedTaskId] = useState<string>(defaultTask?.id ?? '');
  const [targetMemberId, setTargetMemberId] = useState<string>(initialToMemberId ?? '');
  const [reason, setReason] = useState<string>(
    initialReason ?? '消除交付瓶颈，均衡团队实时负荷',
  );

  useEffect(() => {
    if (!isOpen) return;
    const task =
      tasks.find((t) => t.id === initialTaskId) ??
      tasks.find((t) => t.isBottleneck) ??
      tasks[0];
    setSelectedTaskId(task?.id ?? '');

    const sortedAvailable = [...memberMetrics]
      .filter(
        (m) =>
          m.member.employmentStatus !== 'resigned' &&
          m.member.id !== task?.assigneeId,
      )
      .sort((a, b) => a.loadPct - b.loadPct);

    setTargetMemberId(
      initialToMemberId && initialToMemberId !== task?.assigneeId
        ? initialToMemberId
        : sortedAvailable[0]?.member.id ?? '',
    );
    setReason(initialReason ?? '消除交付瓶颈，均衡团队实时负荷');
  }, [isOpen, initialTaskId, initialToMemberId, initialReason, tasks, memberMetrics]);

  if (!isOpen) return null;

  const activeTask = tasks.find((t) => t.id === selectedTaskId);
  const fromMember = memberMetrics.find((m) => m.member.id === activeTask?.assigneeId);
  const toMember = memberMetrics.find((m) => m.member.id === targetMemberId);
  const activeProject = projects.find((p) => p.id === activeTask?.projectId);

  const fromAfterPct =
    fromMember && activeTask
      ? Math.round(
          ((fromMember.assignedHours - activeTask.hours) / fromMember.member.capacityHours) * 100,
        )
      : 0;
  const toAfterPct =
    toMember && activeTask
      ? Math.round(
          ((toMember.assignedHours + activeTask.hours) / toMember.member.capacityHours) * 100,
        )
      : 0;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeTask || !targetMemberId || targetMemberId === activeTask.assigneeId) return;
    onConfirmDispatch({
      taskId: activeTask.id,
      toMemberId: targetMemberId,
      reason: reason.trim() || '资源负荷动态再平衡',
    });
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="dispatch-modal-title"
    >
      <div
        data-testid="dispatch-modal"
        className="w-full max-w-xl bg-background-primary-default border border-border-button-default rounded-xl shadow-xl overflow-hidden"
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-separator-border">
          <h2 id="dispatch-modal-title" className="text-base font-semibold text-text-primary">
            跨区调度
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭弹窗"
            className="p-1.5 text-text-tertiary hover:text-text-secondary hover:bg-background-tertiary-default rounded-md cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <div>
            <label className="block text-xs font-semibold text-text-secondary mb-1.5">
              待调度任务
            </label>
            <select
              value={selectedTaskId}
              onChange={(e) => {
                const nextId = e.target.value;
                setSelectedTaskId(nextId);
                const nextTask = tasks.find((t) => t.id === nextId);
                if (nextTask && nextTask.assigneeId === targetMemberId) {
                  const alt = [...memberMetrics]
                    .filter(
                      (m) =>
                        m.member.employmentStatus !== 'resigned' &&
                        m.member.id !== nextTask.assigneeId,
                    )
                    .sort((a, b) => a.loadPct - b.loadPct)[0];
                  if (alt) setTargetMemberId(alt.member.id);
                }
              }}
              className="w-full px-3 py-2 text-sm bg-background-primary-default border border-border-button-hover rounded-lg focus:outline-none focus:ring-2 focus:ring-border-focus-ring/20 focus:border-accent-600"
            >
              {tasks.map((task) => {
                const owner = memberMetrics.find((m) => m.member.id === task.assigneeId);
                const proj = projects.find((p) => p.id === task.projectId);
                return (
                  <option key={task.id} value={task.id}>
                    {task.isBottleneck ? '[瓶颈] ' : ''}
                    {task.title} — {proj?.name} ({owner?.member.name} · {task.hours}h)
                  </option>
                );
              })}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-text-secondary mb-1.5">
              接手成员
            </label>
            <select
              value={targetMemberId}
              onChange={(e) => setTargetMemberId(e.target.value)}
              className="w-full px-3 py-2 text-sm bg-background-primary-default border border-border-button-hover rounded-lg focus:outline-none focus:ring-2 focus:ring-border-focus-ring/20 focus:border-accent-600"
            >
              {[...memberMetrics]
                .filter(
                  (m) =>
                    m.member.employmentStatus !== 'resigned' &&
                    m.member.id !== activeTask?.assigneeId,
                )
                .sort((a, b) => a.loadPct - b.loadPct)
                .map((mm) => (
                  <option key={mm.member.id} value={mm.member.id}>
                    {mm.member.name} ({mm.member.role} · {mm.loadPct}% · 余量 {mm.freeHours}h)
                  </option>
                ))}
            </select>
          </div>

          {fromMember && toMember && activeTask && (
            <div className="p-3.5 rounded-lg bg-background-secondary-default border border-border-button-default/80">
              <div className="text-[11px] font-semibold text-text-secondary mb-2">
                负荷变化 ({activeProject?.name} · {activeTask.hours}h)
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="bg-background-primary-default p-2.5 rounded-md border border-border-button-default/70">
                  <div className="text-xs text-text-tertiary">转出 · {fromMember.member.name}</div>
                  <div className="mt-1 flex items-center gap-2 font-mono-tabular text-sm">
                    <span className="text-text-error-primary font-semibold">{fromMember.loadPct}%</span>
                    <ArrowRight className="w-3.5 h-3.5 text-text-tertiary" />
                    <span
                      className={`font-semibold ${
                        fromAfterPct > 100 ? 'text-text-error-primary' : 'text-state-success-text'
                      }`}
                    >
                      {fromAfterPct}%
                    </span>
                  </div>
                </div>

                <div className="bg-background-primary-default p-2.5 rounded-md border border-border-button-default/70">
                  <div className="text-xs text-text-tertiary">接手 · {toMember.member.name}</div>
                  <div className="mt-1 flex items-center gap-2 font-mono-tabular text-sm">
                    <span className="text-state-success-text font-semibold">{toMember.loadPct}%</span>
                    <ArrowRight className="w-3.5 h-3.5 text-text-tertiary" />
                    <span
                      className={`font-semibold ${
                        toAfterPct > 100
                          ? 'text-text-error-primary'
                          : toAfterPct >= 88
                          ? 'text-status-yellow-text'
                          : 'text-accent-600'
                      }`}
                    >
                      {toAfterPct}%
                    </span>
                  </div>
                </div>
              </div>
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-text-secondary mb-1.5">
              调度原因
            </label>
            <input
              type="text"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="输入调度原因..."
              className="w-full px-3 py-2 text-sm bg-background-primary-default border border-border-button-hover rounded-lg focus:outline-none focus:ring-2 focus:ring-border-focus-ring/20 focus:border-accent-600"
            />
          </div>

          <div className="pt-2 flex items-center justify-end gap-2.5 border-t border-separator-border">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-medium text-text-secondary bg-background-primary-default border border-border-button-default rounded-lg hover:bg-background-secondary-default cursor-pointer"
            >
              取消
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-xs font-medium text-text-white bg-accent-600 rounded-lg hover:bg-accent-700 transition-colors cursor-pointer"
            >
              确认调度
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
