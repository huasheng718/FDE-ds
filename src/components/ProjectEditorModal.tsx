import { useState, type FormEvent } from 'react';
import { X } from 'lucide-react';
import type { FdeProject } from '../types/fde';
import { STATUS_META } from '../utils/fdeMetrics';
import {
  DEFAULT_PROJECT_DRAFT,
  PROJECT_HEALTH_STATUSES,
  PROJECT_STAGES,
  PROJECT_TEAM_GROUPS,
  projectToDraft,
  validateProjectDraft,
  type ProjectDraft,
} from '../app/handlers/projects';

const fieldClass =
  'w-full px-3 py-2 text-xs bg-background-primary-default border border-border-button-hover rounded-lg focus:outline-none focus:border-accent-600';
const monoClass = `${fieldClass} font-mono-tabular`;
const labelClass = 'block text-xs font-medium text-text-secondary mb-1';
const choiceClass = (active: boolean) =>
  `px-2 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-focus-ring ${
    active
      ? 'bg-background-primary-default text-text-primary shadow-xs'
      : 'text-text-secondary hover:text-text-primary'
  }`;

interface ProjectEditorModalProps {
  project: FdeProject | null;
  projects: FdeProject[];
  onClose: () => void;
  onSave: (draft: ProjectDraft) => void;
}

export function ProjectEditorModal({
  project,
  projects,
  onClose,
  onSave,
}: ProjectEditorModalProps) {
  const [draft, setDraft] = useState<ProjectDraft>(() =>
    project ? projectToDraft(project) : DEFAULT_PROJECT_DRAFT,
  );
  const [showMore, setShowMore] = useState(Boolean(project));
  const [error, setError] = useState<string | null>(null);

  const update = <K extends keyof ProjectDraft>(key: K, value: ProjectDraft[K]) => {
    setDraft((prev) => ({ ...prev, [key]: value }));
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    const message = validateProjectDraft(draft, projects, project?.id);
    if (message) {
      setError(message);
      return;
    }
    onSave(draft);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="project-editor-title"
    >
      <div
        data-testid="project-editor-modal"
        className="bg-background-primary-default border border-border-button-default rounded-xl w-full max-w-5xl max-h-[92vh] flex flex-col overflow-hidden shadow-xl"
      >
        <div className="px-5 py-4 border-b border-border-button-default flex items-center justify-between gap-3 shrink-0">
          <h3 id="project-editor-title" className="text-base font-semibold text-text-primary">
            {project ? '编辑项目' : '新增项目'}
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭项目弹窗"
            className="p-1.5 text-text-tertiary hover:text-text-secondary hover:bg-background-tertiary-default rounded-md cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 min-h-0 flex flex-col overflow-hidden">
          <div className="p-5 overflow-y-auto flex-1 min-h-0 grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1.7fr)_minmax(18rem,1fr)] text-xs">
            <div className="flex min-w-0 flex-col gap-3">
              <label className="block">
                <span className={labelClass}>
                  项目名称 <span className="text-text-error-primary">*</span>
                </span>
                <input
                  type="text"
                  required
                  value={draft.name}
                  onChange={(e) => update('name', e.target.value)}
                  placeholder="例如：海外拓展部专项"
                  className={fieldClass}
                />
              </label>
              <label className="block">
                <span className={labelClass}>
                  项目编号 <span className="text-text-error-primary">*</span>
                </span>
                <input
                  type="text"
                  required
                  value={draft.code}
                  onChange={(e) => update('code', e.target.value)}
                  placeholder="如：BP-10"
                  className={monoClass}
                />
              </label>
              <label className="block">
                <span className={labelClass}>客户 / 业务方</span>
                <input
                  type="text"
                  value={draft.client}
                  onChange={(e) => update('client', e.target.value)}
                  placeholder="如：海外拓展部"
                  className={fieldClass}
                />
              </label>
              <label className="block">
                <span className={labelClass}>风险 / 阻塞摘要</span>
                <textarea
                  rows={8}
                  value={draft.blockerSummary}
                  onChange={(e) => update('blockerSummary', e.target.value)}
                  placeholder="补充交付风险、跨组依赖或阻塞说明..."
                  className={fieldClass}
                />
              </label>
              {error && (
                <div
                  role="alert"
                  data-testid="project-editor-error"
                  className="rounded-md border border-border-error-default/50 bg-background-tertiary-error/40 px-2.5 py-2 text-[11px] leading-relaxed text-text-error-primary"
                >
                  {error}
                </div>
              )}
              <details
                open={showMore}
                onToggle={(e) => setShowMore(e.currentTarget.open)}
                className="border-t border-separator-border pt-3"
                data-testid="project-more-settings"
              >
                <summary className="cursor-pointer select-none text-xs font-medium text-text-secondary">
                  更多设置
                </summary>
                <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <label className="block">
                    <span className={labelClass}>本月目标达成 (%)</span>
                    <input
                      type="number"
                      min={0}
                      max={100}
                      value={draft.monthlyGoalPct}
                      onChange={(e) => update('monthlyGoalPct', Number(e.target.value))}
                      className={monoClass}
                    />
                  </label>
                  <label className="block">
                    <span className={labelClass}>本月目标 (%)</span>
                    <input
                      type="number"
                      min={0}
                      max={100}
                      value={draft.monthlyGoalTarget}
                      onChange={(e) => update('monthlyGoalTarget', Number(e.target.value))}
                      className={monoClass}
                    />
                  </label>
                  <label className="block">
                    <span className={labelClass}>知识沉淀（篇）</span>
                    <input
                      type="number"
                      min={0}
                      step={1}
                      value={draft.knowledgeDocsCount}
                      onChange={(e) => update('knowledgeDocsCount', Number(e.target.value))}
                      className={monoClass}
                    />
                  </label>
                  <label className="block">
                    <span className={labelClass}>SLA 剩余天数</span>
                    <input
                      type="number"
                      min={0}
                      step={1}
                      value={draft.slaDaysLeft}
                      onChange={(e) => update('slaDaysLeft', Number(e.target.value))}
                      className={monoClass}
                    />
                  </label>
                </div>
              </details>
            </div>

            <aside className="min-w-0 rounded-xl border border-border-button-default bg-background-secondary-default p-4 space-y-3">
              <fieldset className="min-w-0">
                <legend className={labelClass}>团队分组</legend>
                <div className="grid grid-cols-2 gap-1 p-1 bg-background-tertiary-default rounded-lg" data-testid="project-team-group">
                  {PROJECT_TEAM_GROUPS.map((group) => (
                    <button
                      key={group}
                      type="button"
                      aria-pressed={draft.teamGroup === group}
                      onClick={() => update('teamGroup', group)}
                      className={choiceClass(draft.teamGroup === group)}
                    >
                      {group}
                    </button>
                  ))}
                </div>
              </fieldset>
              <fieldset className="min-w-0">
                <legend className={labelClass}>当前阶段</legend>
                <div className="grid grid-cols-2 gap-1 p-1 bg-background-tertiary-default rounded-lg" data-testid="project-stage-group">
                  {PROJECT_STAGES.map((stage) => (
                    <button
                      key={stage}
                      type="button"
                      aria-pressed={draft.stage === stage}
                      onClick={() => update('stage', stage)}
                      className={choiceClass(draft.stage === stage)}
                    >
                      {stage}
                    </button>
                  ))}
                </div>
              </fieldset>
              <fieldset className="min-w-0">
                <legend className={labelClass}>健康状态</legend>
                <div className="grid grid-cols-3 gap-1 p-1 bg-background-tertiary-default rounded-lg" data-testid="project-status-group">
                  {PROJECT_HEALTH_STATUSES.map((status) => (
                    <button
                      key={status}
                      type="button"
                      aria-pressed={draft.status === status}
                      onClick={() => update('status', status)}
                      className={choiceClass(draft.status === status)}
                    >
                      {STATUS_META[status].label}
                    </button>
                  ))}
                </div>
              </fieldset>
              <label className="block">
                <span className={labelClass}>所属矿区</span>
                <input
                  type="text"
                  value={draft.zoneName}
                  onChange={(e) => update('zoneName', e.target.value)}
                  placeholder="如：BP 西北区 · 海外矿脉"
                  className={fieldClass}
                />
              </label>
              <label className="block">
                <span className={labelClass}>矿种</span>
                <input
                  type="text"
                  value={draft.mineralType}
                  onChange={(e) => update('mineralType', e.target.value)}
                  placeholder="如：跨境业务矿"
                  className={fieldClass}
                />
              </label>
              <div className="grid grid-cols-2 gap-3">
                <label className="block">
                  <span className={labelClass}>项目进度 (%)</span>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={draft.progress}
                    onChange={(e) => update('progress', Number(e.target.value))}
                    className={monoClass}
                  />
                </label>
                <label className="block">
                  <span className={labelClass}>目标进度 (%)</span>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={draft.targetProgress}
                    onChange={(e) => update('targetProgress', Number(e.target.value))}
                    className={monoClass}
                  />
                </label>
              </div>
            </aside>
          </div>

          <div className="px-5 py-3.5 border-t border-border-button-default flex justify-end gap-2 shrink-0">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-medium text-text-secondary bg-background-primary-default border border-border-button-hover hover:bg-background-secondary-default rounded-lg cursor-pointer"
            >
              取消
            </button>
            <button
              type="submit"
              data-testid="submit-project-editor-btn"
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-text-white bg-accent-600 hover:bg-accent-700 rounded-lg cursor-pointer"
            >
              {project ? '保存修改' : '确认创建'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
