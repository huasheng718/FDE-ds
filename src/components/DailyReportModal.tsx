import React, { useMemo, useState } from 'react';
import { X } from 'lucide-react';
import { AiAgentWorker, FdeMember, FdeProject } from '../types/fde';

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

const PRESET_SAMPLES = [
  {
    label: '楚客 · 产研数三端日报',
    text: '【楚客 · 产研 + 技术 + 数据三部协同】今日完成技术研发部代码影响面灰度联调。风险：数据管理部主数据口径仍有 3 张表待核对，单人多线负荷超载。待办：明天将主数据脚本清洗分流给田横或立夫。本月目标+6%，沉淀《产研数三端主数据口径对齐 SOP》。',
  },
  {
    label: '明安 · “峰哥”知识库日报',
    text: '【明安 · AI 助手“峰哥” + 知识库】今日接入海外拓展部多语种文档索引，知识检索准确率提升至 92.8%。待办：明日联合基定补充诉讼文书标准问答集。本月目标+7%，沉淀《跨部门知识库多语种切片架构复盘》。',
  },
  {
    label: '蜂一 · AI 员工归集日报',
    text: '【蜂一 · 日报收集 Agent】今日自动归集全组 7 名人类 FDE 与 4 名 AI 员工日报，四要素解析耗时 1.4s。待办：明日早会前自动校验跨区待办完成状态。本月目标+2%，沉淀《企微日报自动抽取巡检实施清单》。',
  },
  {
    label: '蜂二 · AI 员工知识巡检日报',
    text: '【蜂二 · 知识库统计 Agent】今日完成中央知识巨塔 10 层存量扫描，确认 7F 技能与 9F 代码仓持续高热。风险：2F 方案模板存量仍低于基线。待办：提醒存中与楚客补充业务方案模板。本月目标+3%。',
  },
];

export function DailyReportModal({
  isOpen,
  onClose,
  members,
  aiAgents,
  projects,
  onSubmitReport,
}: DailyReportModalProps) {
  const [rawText, setRawText] = useState(PRESET_SAMPLES[0].text);
  const [selectedAuthorComposite, setSelectedAuthorComposite] = useState(
    `member::${members[0]?.id ?? 'fde-chuke'}`,
  );
  const [selectedProjectId, setSelectedProjectId] = useState(
    projects[0]?.id ?? 'proj-bp-rnd',
  );
  const [reportDate, setReportDate] = useState('2026-12-06');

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
      date: reportDate || '2026-12-06',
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
          <div className="flex flex-wrap items-center gap-2">
            {PRESET_SAMPLES.map((sample) => (
              <button
                key={sample.label}
                type="button"
                onClick={() => setRawText(sample.text)}
                className="px-2.5 py-1 text-xs font-medium text-accent-600 bg-accent-50 hover:bg-accent-100 rounded-md transition-colors cursor-pointer"
              >
                {sample.label}
              </button>
            ))}
          </div>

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
