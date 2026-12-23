import React, { useMemo, useState } from 'react';
import { X } from 'lucide-react';
import { AiAgentWorker, FdeMember, FdeProject } from '../types/fde';
import { formatLocalDate } from '../utils/date';

export interface ParsedReportPayload {
  authorType: 'member' | 'agent';
  memberId: string;
  projectId: string;
  date: string;
  summary: string;
  riskText: string;
  todoText: string;
  monthlyGoalDelta: number;
  knowledgeTitle: string;
  knowledgeType: '排障 SOP' | '架构复盘' | '实施清单';
  rawText: string;
}

interface DailyReportModalProps {
  isOpen: boolean;
  onClose: () => void;
  members: FdeMember[];
  aiAgents: AiAgentWorker[];
  projects: FdeProject[];
  onSubmitReport: (parsed: ParsedReportPayload) => void;
}

export function DailyReportModal({
  isOpen,
  onClose,
  members,
  aiAgents,
  projects,
  onSubmitReport,
}: DailyReportModalProps) {
  const [rawText, setRawText] = useState('');
  const [selectedAuthorComposite, setSelectedAuthorComposite] = useState(
    `member::${members[0]?.id ?? 'fde-chuke'}`,
  );
  const [selectedProjectId, setSelectedProjectId] = useState(
    projects[0]?.id ?? 'proj-bp-rnd',
  );
  const [reportDate, setReportDate] = useState(() => formatLocalDate());

  // Lightweight deterministic extractor from raw daily report text
  const extracted = useMemo(() => {
    const matchedAgent = aiAgents.find((a) => rawText.includes(a.name));
    const matchedMember = members.find((m) => rawText.includes(m.name));

    let authorType: 'member' | 'agent' = 'member';
    let memberId = members[0]?.id ?? 'fde-chuke';

    if (matchedAgent) {
      authorType = 'agent';
      memberId = matchedAgent.id;
    } else if (matchedMember) {
      authorType = 'member';
      memberId = matchedMember.id;
    } else {
      const [sType, sId] = selectedAuthorComposite.split('::');
      authorType = sType === 'agent' ? 'agent' : 'member';
      memberId = sId || memberId;
    }

    const matchedProject = projects.find(
      (p) =>
        rawText.includes(p.name) ||
        rawText.includes(p.client.slice(0, 2)) ||
        rawText.includes(p.zoneName.slice(0, 2)),
    );

    const riskMatch = rawText.match(/风险[：:]\s*([^。\n]+)/);
    const todoMatch = rawText.match(/待办[：:]\s*([^。\n]+)/);
    const goalMatch = rawText.match(/本月目标\s*\+?(\d+)%/);
    const docMatch = rawText.match(/《([^》]+)》/);

    const knowledgeTitle = docMatch ? `《${docMatch[1]}》` : '';
    const knowledgeType: '排障 SOP' | '架构复盘' | '实施清单' = knowledgeTitle.includes('复盘')
      ? '架构复盘'
      : knowledgeTitle.includes('清单') || knowledgeTitle.includes('手册')
      ? '实施清单'
      : '排障 SOP';

    return {
      authorType,
      memberId,
      projectId: matchedProject?.id ?? selectedProjectId,
      summary: rawText.split(/[。！？]/)[0]?.trim() || rawText.slice(0, 48),
      riskText: riskMatch?.[1]?.trim() ?? '',
      todoText: todoMatch?.[1]?.trim() ?? '',
      monthlyGoalDelta: goalMatch ? Number(goalMatch[1]) : 3,
      knowledgeTitle,
      knowledgeType,
    };
  }, [rawText, members, aiAgents, projects, selectedAuthorComposite, selectedProjectId]);

  if (!isOpen) return null;

  const activeAuthorName =
    extracted.authorType === 'agent'
      ? `${aiAgents.find((a) => a.id === extracted.memberId)?.name ?? 'AI Agent'} (AI 员工)`
      : members.find((m) => m.id === extracted.memberId)?.name ?? '成员';
  const activeProject = projects.find((p) => p.id === extracted.projectId);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!rawText.trim()) return;
    onSubmitReport({
      ...extracted,
      date: reportDate || formatLocalDate(),
      rawText: rawText.trim(),
    });
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="daily-report-modal-title"
    >
      <div
        data-testid="daily-report-modal"
        className="w-full max-w-2xl bg-background-primary-default border border-border-button-default rounded-xl shadow-xl overflow-hidden"
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-separator-border">
          <h2 id="daily-report-modal-title" className="text-base font-semibold text-text-primary">
            录入日报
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

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-text-secondary mb-1">
                汇报成员 / AI 员工
              </label>
              <select
                value={`${extracted.authorType}::${extracted.memberId}`}
                onChange={(e) => setSelectedAuthorComposite(e.target.value)}
                className="w-full px-3 py-1.5 text-xs bg-background-primary-default border border-border-button-hover rounded-lg"
              >
                <optgroup label="人类 FDE">
                  {members.map((m) => (
                    <option key={m.id} value={`member::${m.id}`}>
                      {m.name} · {m.role}
                    </option>
                  ))}
                </optgroup>
                <optgroup label="AI Agent 员工">
                  {aiAgents.map((a) => (
                    <option key={a.id} value={`agent::${a.id}`}>
                      {a.name} · {a.role}
                    </option>
                  ))}
                </optgroup>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-text-secondary mb-1">
                关联项目
              </label>
              <select
                value={extracted.projectId}
                onChange={(e) => setSelectedProjectId(e.target.value)}
                className="w-full px-3 py-1.5 text-xs bg-background-primary-default border border-border-button-hover rounded-lg"
              >
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-text-secondary mb-1">
                汇报日期
              </label>
              <input
                type="date"
                value={reportDate}
                onChange={(e) => setReportDate(e.target.value)}
                className="w-full px-3 py-1.5 text-xs font-mono-tabular bg-background-primary-default border border-border-button-hover rounded-lg"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-text-secondary mb-1.5">
              日报正文
            </label>
            <textarea
              rows={4}
              value={rawText}
              onChange={(e) => setRawText(e.target.value)}
              placeholder="输入日报文本..."
              className="w-full px-3 py-2 text-xs leading-relaxed bg-background-primary-default border border-border-button-hover rounded-lg focus:outline-none focus:ring-2 focus:ring-border-focus-ring/20 focus:border-accent-600"
            />
          </div>

          <div className="p-3.5 rounded-lg bg-background-secondary-default border border-border-button-default space-y-2 text-xs">
            <div className="font-semibold text-text-primary">抽取预览</div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px]">
              <div>
                <span className="text-text-tertiary">归属：</span>
                <span className="font-medium text-text-primary">
                  {activeAuthorName} → {activeProject?.name}
                </span>
              </div>
              <div>
                <span className="text-text-tertiary">目标增量：</span>
                <span className="font-mono-tabular font-semibold text-state-success-text">
                  +{extracted.monthlyGoalDelta}%
                </span>
              </div>
              <div className="sm:col-span-2">
                <span className="text-text-tertiary">风险：</span>
                <span className={extracted.riskText ? 'text-text-error-primary font-medium' : 'text-text-tertiary'}>
                  {extracted.riskText || '无'}
                </span>
              </div>
              <div className="sm:col-span-2">
                <span className="text-text-tertiary">待办：</span>
                <span className={extracted.todoText ? 'text-text-primary font-medium' : 'text-text-tertiary'}>
                  {extracted.todoText || '无'}
                </span>
              </div>
              <div className="sm:col-span-2">
                <span className="text-text-tertiary">知识：</span>
                <span
                  className={
                    extracted.knowledgeTitle ? 'text-status-cyan-text font-semibold' : 'text-text-tertiary'
                  }
                >
                  {extracted.knowledgeTitle
                    ? `${extracted.knowledgeTitle} (${extracted.knowledgeType})`
                    : '无'}
                </span>
              </div>
            </div>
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
              提交日报
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
